import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository, type EntityManager } from 'typeorm';
import { BranchService } from '../branch/branch.service.js';
import type { Product as ProductRecord } from '../catalog/catalog.types.js';
import { CatalogService } from '../catalog/catalog.service.js';
import { BUSINESS } from '../common/business.js';
import { fromCents, splitInclusiveVat, toCents } from '../common/money.js';
import { SalesmanService } from '../salesman/salesman.service.js';
import type { Branch } from '../branch/branch.entity.js';
import type { Company } from '../company/company.entity.js';
import type { Salesman } from '../salesman/salesman.entity.js';
import { Customer } from '../customer/customer.entity.js';
import type { CreateQuotationDto, UpdateQuotationDto } from './dto/create-quotation.dto.js';
import type {
  InvoiceCompanyDetails,
  InvoiceCustomerDetails,
  InvoiceLine,
  PaymentDetails,
} from '../invoices/invoice.types.js';
import { QuotationDetailEntity } from './quotation-detail.entity.js';
import { QuotationEntity } from './quotation.entity.js';
import type { Quotation } from './quotation.types.js';

/** Shown on quotations for anonymous customers (`customer_id` NULL). */
const WALK_IN_CUSTOMER = 'Walk-in Customer';

/** The parts of a quotation payload that decide its prices and payment. */
type QuotationInput = Pick<
  CreateQuotationDto,
  'items' | 'order_discount_amount' | 'payment' | 'paid_status'
>;

interface PricedLine {
  product: ProductRecord;
  productName: string;
  unitId: number | null;
  unitCode: string;
  conversionFactor: number;
  unitPrice: number;
  quantity: number;
  baseQuantity: number;
  itemDiscountCents: number;
  grossCents: number;
  orderShareCents: number;
  taxableCents: number;
  netCents: number;
  taxCents: number;
}

/** Company, branch and customer details shown on the quotation. */
interface QuotationContext {
  companyName: string;
  branchLocation: string | null;
  companyDetails: InvoiceCompanyDetails | null;
  customerDetails: InvoiceCustomerDetails | null;
}

/** A quotation cart priced from the catalog, ready to be written. */
interface PricedQuotation {
  pricedLines: PricedLine[];
  subtotalCents: number;
  taxCents: number;
  grandCents: number;
  discountCents: number;
  payment: PaymentDetails;
}

const fromMilli = (milli: number): number => Math.round(milli) / 1000;

@Injectable()
export class QuotationsService {
  constructor(
    @InjectRepository(QuotationEntity)
    private readonly quotations: Repository<QuotationEntity>,
    @InjectRepository(QuotationDetailEntity)
    private readonly details: Repository<QuotationDetailEntity>,
    private readonly dataSource: DataSource,
    private readonly catalogService: CatalogService,
    private readonly salesmanService: SalesmanService,
    private readonly branchService: BranchService,
  ) {}

  /** All quotations, newest first. */
  async findAll(): Promise<Quotation[]> {
    const headers = await this.quotations.find({ order: { created_at: 'DESC' } });
    return this.hydrateQuotations(headers);
  }

  async findOne(id: number): Promise<Quotation> {
    const header = await this.quotations.findOneBy({ id });
    if (!header) {
      throw new NotFoundException(`Quotation ${id} was not found`);
    }
    const lines = await this.details.find({
      where: { quotation_id: id },
      order: { line_number: 'ASC' },
    });
    const context = (await this.contextByQuotation([header])).get(header.id) ?? null;
    return this.toRecord(header, lines, context);
  }

  async create(dto: CreateQuotationDto): Promise<Quotation> {
    const salesman = await this.salesmanService.findOneOrFail(dto.salesman_id);
    const branch = await this.branchService.findOneWithCompanyOrFail(salesman.branch_id);
    const company = branch.company;
    const priced = await this.priceQuotation(dto);

    const createdAt = new Date();
    const totals = this.totalsSnapshot(priced);
    const detailRows = this.buildDetailRows(priced.pricedLines);

    // No stock or accounting rows: a quotation is only an offer.
    const quotationId = await this.runLockedTransaction(
      this.quotationNumberLockName(createdAt, branch.id),
      async (manager) => {
        const quotationNumber = await this.nextQuotationNumber(
          manager,
          createdAt,
          branch.id,
        );
        const header: Omit<QuotationEntity, 'id'> = {
          quotation_number: quotationNumber,
          paid_status: dto.paid_status ?? null,
          created_at: createdAt,
          customer_id: dto.customer_id?.trim() || null,
          customer_name: dto.customer_name?.trim() || null,
          ...this.salesSnapshot(salesman, branch, company),
          ...totals,
        };
        const savedHeader = await manager.getRepository(QuotationEntity).save(header);
        const rows = detailRows.map((row) => ({
          ...row,
          quotation_id: savedHeader.id,
        }));
        await manager.getRepository(QuotationDetailEntity).insert(rows);
        return savedHeader.id;
      },
    );
    return this.findOne(quotationId);
  }

  async update(id: number, dto: UpdateQuotationDto): Promise<Quotation> {
    const salesman = await this.salesmanService.findOneOrFail(dto.salesman_id);
    const branch = await this.branchService.findOneWithCompanyOrFail(salesman.branch_id);
    const company = branch.company;
    const priced = await this.priceQuotation(dto);
    const detailRows = this.buildDetailRows(priced.pricedLines);
    const totals = this.totalsSnapshot(priced);

    const savedId = await this.dataSource.transaction(async (manager) => {
      const quotations = manager.getRepository(QuotationEntity);
      const header = await quotations.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!header) {
        throw new NotFoundException(`Quotation ${id} was not found`);
      }

      Object.assign(header, this.salesSnapshot(salesman, branch, company), totals, {
        paid_status: dto.paid_status ?? header.paid_status,
      });
      if (dto.customer_id !== undefined) {
        header.customer_id = dto.customer_id?.trim() || null;
      }
      if (dto.customer_name !== undefined) {
        header.customer_name = dto.customer_name?.trim() || null;
      }
      const savedHeader = await quotations.save(header);

      await manager.getRepository(QuotationDetailEntity).delete({ quotation_id: id });
      const rows = detailRows.map((row) => ({ ...row, quotation_id: id }));
      await manager.getRepository(QuotationDetailEntity).insert(rows);
      return savedHeader.id;
    });
    return this.findOne(savedId);
  }

  /** Prices a quotation cart from the catalog and validates its payment. */
  private async priceQuotation(dto: QuotationInput): Promise<PricedQuotation> {
    const lines = await Promise.all(
      dto.items.map(async (item) => {
        const product = await this.catalogService.findByIdOrFail(item.product_id);
        const productUnits = product.units ?? [];
        const selectedUnit = item.unit_id
          ? productUnits.find((u) => u.unit_id === item.unit_id)
          : (productUnits.find((u) => u.is_default_sale && u.can_sell) ??
            productUnits.find((u) => u.unit_id === product.base_unit_id) ??
            productUnits[0]);

        if (item.unit_id && !selectedUnit) {
          throw new BadRequestException(
            `Unit ${item.unit_id} is not configured for ${product.name_en}`,
          );
        }
        if (selectedUnit) {
          if (!selectedUnit.can_sell) {
            throw new BadRequestException(
              `Product ${product.name_en} cannot be sold in unit ${selectedUnit.unit?.code ?? selectedUnit.unit_id}`,
            );
          }
          if (
            selectedUnit.unit &&
            !selectedUnit.unit.allow_fraction &&
            Math.abs(item.quantity - Math.round(item.quantity)) > 1e-6
          ) {
            throw new BadRequestException(
              `Unit ${selectedUnit.unit.code} requires a whole-number quantity for ${product.name_en}`,
            );
          }
        }

        const unitId = selectedUnit?.unit_id ?? product.base_unit_id ?? null;
        const unitCode = selectedUnit?.unit?.code ?? product.unit;
        const conversionFactor = selectedUnit?.conversion_factor ?? 1;
        const unitPrice = item.unit_price ?? selectedUnit?.sale_price ?? product.price;
        const productName = item.product_name?.trim() || product.name_en;
        const baseQuantity = fromMilli(Math.round(item.quantity * conversionFactor * 1000));

        const itemDiscountCents = toCents(item.discount_amount);
        const grossCents = Math.max(
          0,
          Math.round(unitPrice * item.quantity * 100) - itemDiscountCents,
        );
        return {
          product,
          productName,
          unitId,
          unitCode,
          conversionFactor,
          unitPrice,
          quantity: item.quantity,
          baseQuantity,
          itemDiscountCents,
          grossCents,
        };
      }),
    );

    const totalGrossCents = lines.reduce((sum, line) => sum + line.grossCents, 0);
    const orderDiscountCents = Math.min(
      toCents(dto.order_discount_amount),
      totalGrossCents,
    );

    let allocatedCents = 0;
    const pricedLines = lines.map((line, index) => {
      const isLastLine = index === lines.length - 1;
      const orderShareCents =
        orderDiscountCents === 0
          ? 0
          : isLastLine
            ? orderDiscountCents - allocatedCents
            : Math.round((orderDiscountCents * line.grossCents) / totalGrossCents);
      allocatedCents += orderShareCents;

      const taxableCents = line.grossCents - orderShareCents;
      const { netCents, taxCents } = splitInclusiveVat(taxableCents, line.product.vat_rate);

      return { ...line, orderShareCents, taxableCents, netCents, taxCents };
    });

    const subtotalCents = pricedLines.reduce((sum, line) => sum + line.netCents, 0);
    const taxCents = pricedLines.reduce((sum, line) => sum + line.taxCents, 0);
    const grandCents = subtotalCents + taxCents;
    const discountCents = pricedLines.reduce(
      (sum, line) => sum + line.itemDiscountCents + line.orderShareCents,
      0,
    );

    const payment = this.buildPayment(dto.payment, grandCents, dto.paid_status);

    return {
      pricedLines,
      subtotalCents,
      taxCents,
      grandCents,
      discountCents,
      payment,
    };
  }

  private async hydrateQuotations(headers: QuotationEntity[]): Promise<Quotation[]> {
    if (headers.length === 0) return [];
    const ids = headers.map((header) => header.id);
    const lines = await this.details.find({
      where: { quotation_id: In(ids) },
      order: { line_number: 'ASC' },
    });
    const linesByQuotation = new Map<number, QuotationDetailEntity[]>();
    for (const line of lines) {
      const group = linesByQuotation.get(line.quotation_id);
      if (group) group.push(line);
      else linesByQuotation.set(line.quotation_id, [line]);
    }
    const contexts = await this.contextByQuotation(headers);
    return headers.map((header) =>
      this.toRecord(
        header,
        linesByQuotation.get(header.id) ?? [],
        contexts.get(header.id) ?? null,
      ),
    );
  }

  private companyDetails(company: Company): InvoiceCompanyDetails {
    return {
      name: company.name,
      vat_number: company.vat_number,
      crn: company.crn,
      phone: company.phone ?? null,
      city: company.city,
      city_subdivision: company.city_subdivision,
      street: company.street,
      building: company.building,
      postal: company.postal,
      plot: company.plot,
    };
  }

  private customerDetails(customer: Customer): InvoiceCustomerDetails {
    return {
      name: customer.name,
      vat_number: customer.vat_number,
      crn: customer.crn,
      phone: customer.phone ?? null,
      email: customer.email ?? null,
      street: customer.street,
      building: customer.building,
      city: customer.city,
      city_subdivision: customer.city_subdivision,
      postal: customer.postal,
      plot: customer.plot,
    };
  }

  /** Company, branch and customer details per quotation id. */
  private async contextByQuotation(
    headers: QuotationEntity[],
  ): Promise<Map<number, QuotationContext>> {
    const branchIds = [
      ...new Set(
        headers
          .map((header) => header.branch_id)
          .filter((id): id is number => typeof id === 'number'),
      ),
    ];
    const customerIds = [
      ...new Set(
        headers
          .map((header) => (header.customer_id ? Number(header.customer_id) : NaN))
          .filter((id) => Number.isInteger(id) && id > 0),
      ),
    ];
    const [branches, customers] = await Promise.all([
      branchIds.length > 0
        ? this.branchService.findWithCompanyByIds(branchIds)
        : Promise.resolve([]),
      customerIds.length > 0
        ? this.dataSource.getRepository(Customer).find({ where: { id: In(customerIds) } })
        : Promise.resolve([] as Customer[]),
    ]);
    const detailsByBranch = new Map<number, InvoiceCompanyDetails>(
      branches.map((branch) => [branch.id, this.companyDetails(branch.company)]),
    );
    const locationByBranch = new Map<number, string | null>(
      branches.map((branch) => [branch.id, branch.location?.trim() || null]),
    );
    const customerById = new Map<number, InvoiceCustomerDetails>(
      customers.map((customer) => [customer.id, this.customerDetails(customer)]),
    );
    const result = new Map<number, QuotationContext>();
    for (const header of headers) {
      const companyDetails =
        header.branch_id !== null ? detailsByBranch.get(header.branch_id) ?? null : null;
      const branchLocation =
        header.branch_id !== null ? locationByBranch.get(header.branch_id) ?? null : null;
      const customerDetails = header.customer_id
        ? customerById.get(Number(header.customer_id)) ?? null
        : null;
      result.set(header.id, {
        companyName: companyDetails?.name ?? '',
        branchLocation,
        companyDetails,
        customerDetails,
      });
    }
    return result;
  }

  /** Snapshot columns that record who prepared the quotation and from which branch. */
  private salesSnapshot(salesman: Salesman, branch: Branch, company: Company) {
    return {
      cashier_id: salesman.id,
      // The legacy snapshot columns are 120 chars wide; branch/salesman names are 180.
      cashier_name_en: salesman.name.slice(0, 120),
      cashier_name_ar: salesman.name.slice(0, 120),
      branch_id: salesman.branch_id,
      branch_name_en: branch.name.slice(0, 120),
      branch_name_ar: branch.name.slice(0, 120),
      // The company VAT number is the seller VAT shown on the document.
      vat_number: company.vat_number || BUSINESS.vatNumber,
    };
  }

  /** Totals and payment columns, recomputed on every save or edit. */
  private totalsSnapshot(priced: PricedQuotation) {
    const { payment } = priced;
    return {
      subtotal: fromCents(priced.subtotalCents),
      tax_amount: fromCents(priced.taxCents),
      discount_amount: fromCents(priced.discountCents),
      grand_total: fromCents(priced.grandCents),
      payment_method: payment.method,
      cash_tendered: payment.cash_tendered ?? null,
      cash_change: payment.cash_change ?? null,
      cash_amount: payment.cash_amount ?? null,
      card_amount: payment.card_amount ?? null,
      card_ref: payment.card_ref ?? null,
    };
  }

  private buildDetailRows(
    pricedLines: PricedQuotation['pricedLines'],
  ): Array<Omit<QuotationDetailEntity, 'id' | 'quotation_id'>> {
    return pricedLines.map((line, index) => ({
      line_number: index + 1,
      product_id: line.product.id,
      product_name_en: line.productName,
      product_name_ar: line.product.name_ar,
      barcode: line.product.barcode,
      sku: line.product.sku,
      category_id: line.product.category_id,
      unit_id: line.unitId,
      unit: line.unitCode,
      conversion_factor: line.conversionFactor,
      quantity: line.quantity,
      base_quantity: line.baseQuantity,
      unit_price: line.unitPrice,
      vat_rate: line.product.vat_rate,
      discount_amount: fromCents(line.itemDiscountCents + line.orderShareCents),
      line_total: fromCents(line.taxableCents),
      net_amount: fromCents(line.netCents),
      tax_amount: fromCents(line.taxCents),
    }));
  }

  private dayStamp(date: Date): string {
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('');
  }

  /** MySQL named lock key for one branch/day sequence (max 64 chars). */
  private quotationNumberLockName(date: Date, branchId: number): string {
    return `quotation-number:${branchId}:${this.dayStamp(date)}`;
  }

  /**
   * Runs a transaction while holding a MySQL named lock on the same connection.
   * The lock is released only after commit, so the next request sees the new
   * number when it reads the sequence.
   */
  private async runLockedTransaction<T>(
    lockName: string,
    work: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    let locked = false;
    try {
      const rows = await queryRunner.query('SELECT GET_LOCK(?, 10) AS acquired', [lockName]);
      if (Number(rows?.[0]?.acquired) !== 1) {
        throw new Error('Could not lock the document number sequence');
      }
      locked = true;
      const result = await work(queryRunner.manager);
      await queryRunner.commitTransaction();
      return result;
    } catch (error) {
      if (queryRunner.isTransactionActive) {
        await queryRunner.rollbackTransaction();
      }
      throw error;
    } finally {
      if (locked) {
        try {
          await queryRunner.query('SELECT RELEASE_LOCK(?)', [lockName]);
        } catch {
          // The connection is about to be released; MySQL frees the lock with it.
        }
      }
      await queryRunner.release();
    }
  }

  /** Reads the next number inside the locking transaction's manager. */
  private async nextQuotationNumber(
    manager: EntityManager,
    date: Date,
    branchId: number,
  ): Promise<string> {
    const day = this.dayStamp(date);
    // The sequence restarts for each branch on each day.
    const prefix = `QUO-${day}-B${branchId}-`;

    const last = await manager
      .getRepository(QuotationEntity)
      .createQueryBuilder('quotation')
      .where('quotation.quotation_number LIKE :prefix', { prefix: `${prefix}%` })
      .orderBy('quotation.quotation_number', 'DESC')
      .getOne();

    const lastSequence = last ? Number(last.quotation_number.slice(prefix.length)) : 0;
    return `${prefix}${String(lastSequence + 1).padStart(4, '0')}`;
  }

  private buildPayment(
    payment: CreateQuotationDto['payment'],
    grandCents: number,
    paidStatus?: CreateQuotationDto['paid_status'],
  ): PaymentDetails {
    if (payment.method === 'cash') {
      // A due (credit) quotation carries no cash tendered at posting time.
      if (paidStatus === 'Due') {
        return { method: 'cash' };
      }
      if (payment.cash_tendered === undefined) {
        throw new BadRequestException('cash_tendered is required for cash payments');
      }
      const tenderedCents = toCents(payment.cash_tendered);
      if (tenderedCents < grandCents) {
        throw new BadRequestException('Cash tendered is less than the amount due');
      }
      return {
        method: 'cash',
        cash_tendered: fromCents(tenderedCents),
        cash_change: fromCents(tenderedCents - grandCents),
      };
    }

    if (payment.method === 'card') {
      return {
        method: 'card',
        card_amount: fromCents(grandCents),
        ...(payment.card_ref ? { card_ref: payment.card_ref } : {}),
      };
    }

    const cashCents = toCents(payment.cash_amount ?? 0);
    const cardCents = toCents(payment.card_amount ?? 0);
    if (cashCents + cardCents !== grandCents) {
      throw new BadRequestException('Split payment amounts must add up to the grand total');
    }
    return {
      method: 'split',
      cash_amount: fromCents(cashCents),
      card_amount: fromCents(cardCents),
      ...(payment.card_ref ? { card_ref: payment.card_ref } : {}),
    };
  }

  /** Maps a header plus its stored lines back to the API quotation shape. */
  private toRecord(
    header: QuotationEntity,
    lines: QuotationDetailEntity[],
    context: QuotationContext | null = null,
  ): Quotation {
    const orderedLines = [...lines].sort((a, b) => a.line_number - b.line_number);
    const items: InvoiceLine[] = orderedLines.map((line) => {
      const product: ProductRecord = {
        id: line.product_id,
        name_en: line.product_name_en,
        name_ar: line.product_name_ar,
        barcode: line.barcode,
        sku: line.sku,
        category_id: line.category_id,
        price: line.unit_price,
        cost_price: 0,
        vat_rate: line.vat_rate,
        unit: line.unit,
        stock_quantity: 0,
        image: null,
        color: null,
      };
      const conversionFactor = line.conversion_factor > 0 ? line.conversion_factor : 1;
      const baseQuantity =
        line.base_quantity > 0 ? line.base_quantity : line.quantity * conversionFactor;
      return {
        id: line.product_id,
        unit_id: line.unit_id ?? null,
        unit_code: line.unit,
        conversion_factor: conversionFactor,
        base_quantity: baseQuantity,
        product,
        quantity: line.quantity,
        unit_price: line.unit_price,
        discount_amount: line.discount_amount,
        net_amount: line.net_amount,
        tax_amount: line.tax_amount,
        line_total: line.line_total,
      };
    });

    const payment: PaymentDetails = { method: header.payment_method };
    if (header.cash_tendered !== null) payment.cash_tendered = header.cash_tendered;
    if (header.cash_change !== null) payment.cash_change = header.cash_change;
    if (header.cash_amount !== null) payment.cash_amount = header.cash_amount;
    if (header.card_amount !== null) payment.card_amount = header.card_amount;
    if (header.card_ref) payment.card_ref = header.card_ref;

    return {
      id: header.id,
      quotation_number: header.quotation_number,
      paid_status: header.paid_status,
      created_at: header.created_at.toISOString(),
      customer_id: header.customer_id,
      customer_name:
        header.customer_name ?? (header.customer_id ? 'Customer' : WALK_IN_CUSTOMER),
      cashier_id: header.cashier_id,
      cashier_name_en: header.cashier_name_en,
      cashier_name_ar: header.cashier_name_ar,
      company_name: context?.companyName ?? null,
      company_details: context?.companyDetails ?? null,
      customer_details: context?.customerDetails ?? null,
      branch_name_en: header.branch_name_en,
      branch_name_ar: header.branch_name_ar,
      branch_location: context?.branchLocation ?? null,
      vat_number: header.vat_number,
      items,
      subtotal: header.subtotal,
      tax_amount: header.tax_amount,
      discount_amount: header.discount_amount,
      grand_total: header.grand_total,
      payment,
    };
  }
}
