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
import type { CreateInvoiceReturnDto } from './dto/create-invoice-return.dto.js';
import type { CreateInvoiceDto, UpdateInvoiceDto } from './dto/create-invoice.dto.js';
import type {
  DayWiseReportDetailsQuery,
  DayWiseReportQuery,
} from './dto/report-query.dto.js';
import type { Salesman } from '../salesman/salesman.entity.js';
import { AccountLink } from '../account-links/account-link.entity.js';
import { AccountTransactionDetail } from '../account-transaction-details/account-transaction-detail.entity.js';
import { Product } from '../catalog/product.entity.js';
import { Customer } from '../customer/customer.entity.js';
import { InvoiceDetailEntity } from './invoice-detail.entity.js';
import { InvoiceReturnDetailEntity } from './invoice-return-detail.entity.js';
import { InvoiceEntity } from './invoice.entity.js';
import { CustomerBalance } from '../customer-balance/customer-balance.entity.js';
import type { CustomerBalanceTransactionType } from '../customer-balance/customer-balance.entity.js';
import type {
  DayWiseReport,
  DayWiseReportInvoice,
  DayWiseReportRow,
  Invoice,
  SalesWithVatReport,
  SalesWithVatReportRow,
  InvoiceCompanyDetails,
  InvoiceCustomerDetails,
  InvoiceLine,
  PaymentDetails,
  ReturnableInvoice,
  ReturnableInvoiceLine,
  ReturnUnitOption,
} from './invoice.types.js';
import { buildZatcaQrPayload } from './zatca-qr.js';

/** Shown on receipts for anonymous sales (`customer_id` NULL). */
const WALK_IN_CUSTOMER = 'Walk-in Customer';

/** The parts of an invoice payload that decide its prices and payment. */
type InvoiceInput = Pick<CreateInvoiceDto, 'items' | 'order_discount_amount' | 'payment' | 'paid_status'>;

interface PricedLine {
  product: ProductRecord;
  productName: string;
  unitId: number | null;
  unitCode: string;
  conversionFactor: number;
  unitPrice: number;
  unitCost: number;
  quantity: number;
  baseQuantity: number;
  itemDiscountCents: number;
  grossCents: number;
  orderShareCents: number;
  taxableCents: number;
  netCents: number;
  taxCents: number;
}

/** Company, branch and customer details shown on the receipt for one invoice. */
interface InvoiceContext {
  companyName: string;
  branchLocation: string | null;
  companyDetails: InvoiceCompanyDetails | null;
  customerDetails: InvoiceCustomerDetails | null;
}

/** A cart priced from the catalog, ready to be written as header and lines. */
interface PricedInvoice {
  pricedLines: PricedLine[];
  stockNeeded: Map<number, number>;
  subtotalCents: number;
  taxCents: number;
  grandCents: number;
  discountCents: number;
  payment: PaymentDetails;
}

/** Converts quantities to integer milli-units (0.001) to avoid float drift. */
const toMilli = (value: number): number => Math.round(value * 1000);
const fromMilli = (milli: number): number => Math.round(milli) / 1000;

@Injectable()
export class InvoicesService {
  constructor(
    @InjectRepository(InvoiceEntity)
    private readonly invoices: Repository<InvoiceEntity>,
    @InjectRepository(InvoiceDetailEntity)
    private readonly details: Repository<InvoiceDetailEntity>,
    @InjectRepository(InvoiceReturnDetailEntity)
    private readonly returnDetails: Repository<InvoiceReturnDetailEntity>,
    private readonly dataSource: DataSource,
    private readonly catalogService: CatalogService,
    private readonly salesmanService: SalesmanService,
    private readonly branchService: BranchService,
  ) {}

  async findAll(): Promise<Invoice[]> {
    const headers = await this.invoices.find({ order: { created_at: 'DESC' } });
    return this.hydrateInvoices(headers);
  }

  /** Only sales rung up on the POS screen, newest first. */
  async findPosInvoices(): Promise<Invoice[]> {
    const headers = await this.invoices.find({
      where: { invoice_type: 'POS' },
      order: { created_at: 'DESC' },
    });
    return this.hydrateInvoices(headers);
  }

  /** Only ERP sales invoices, newest first. */
  async findErpInvoices(): Promise<Invoice[]> {
    const headers = await this.invoices.find({
      where: { invoice_type: 'ERP' },
      order: { created_at: 'DESC' },
    });
    return this.hydrateInvoices(headers);
  }

  /** Only sales return invoices (`INV-RET`), newest first. */
  async findReturnInvoices(): Promise<Invoice[]> {
    const headers = await this.invoices.find({
      where: { invoice_type: 'INV-RET' },
      order: { created_at: 'DESC' },
    });
    return this.hydrateInvoices(headers);
  }

  /** First moment of the requested local day, or the next day when `end` is true. */
  private reportDateBoundary(value: string | undefined, end: boolean): Date | null {
    if (!value) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return null;
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + (end ? 1 : 0));
  }

  /** Base query for report invoices with the date, salesman and branch filters. */
  private reportInvoiceQuery(query: DayWiseReportQuery, types: string[]) {
    const qb = this.invoices
      .createQueryBuilder('invoice')
      .where('invoice.invoice_type IN (:...types)', { types });
    const from = this.reportDateBoundary(query.from, false);
    const to = this.reportDateBoundary(query.to, true);
    if (from) qb.andWhere('invoice.created_at >= :from', { from });
    if (to) qb.andWhere('invoice.created_at < :to', { to });
    if (query.salesman_id) qb.andWhere('invoice.cashier_id = :salesmanId', { salesmanId: query.salesman_id });
    if (query.branch_id) qb.andWhere('invoice.branch_id = :branchId', { branchId: query.branch_id });
    return qb;
  }

  /** Daily totals of sales, returns, tax and net amounts. */
  async getDayWiseReport(query: DayWiseReportQuery): Promise<DayWiseReport> {
    const round2 = (value: number) => Math.round(value * 100) / 100;
    const invoices = await this.reportInvoiceQuery(query, ['POS', 'ERP', 'INV-RET'])
      .orderBy('invoice.created_at', 'ASC')
      .getMany();

    const days = new Map<string, {
      salesBefore: number;
      salesTax: number;
      returnsBefore: number;
      returnsTax: number;
    }>();
    for (const invoice of invoices) {
      const date = invoice.created_at;
      const key = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
      ].join('-');
      const day = days.get(key) ?? { salesBefore: 0, salesTax: 0, returnsBefore: 0, returnsTax: 0 };
      if (invoice.invoice_type === 'INV-RET') {
        day.returnsBefore += invoice.subtotal;
        day.returnsTax += invoice.tax_amount;
      } else {
        day.salesBefore += invoice.subtotal;
        day.salesTax += invoice.tax_amount;
      }
      days.set(key, day);
    }

    const rows: DayWiseReportRow[] = [...days.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, day]) => {
        const salesBefore = round2(day.salesBefore);
        const salesTax = round2(day.salesTax);
        const returnsBefore = round2(day.returnsBefore);
        const returnsTax = round2(day.returnsTax);
        const netSales = round2(salesBefore + salesTax);
        const netReturns = round2(returnsBefore + returnsTax);
        return {
          date,
          sales_before_tax: salesBefore,
          sales_tax: salesTax,
          net_sales: netSales,
          returns_before_tax: returnsBefore,
          returns_tax: returnsTax,
          net_returns: netReturns,
          net_tax: round2(salesTax - returnsTax),
          final_net: round2(netSales - netReturns),
        };
      });

    const sum = (pick: (row: DayWiseReportRow) => number) =>
      round2(rows.reduce((total, row) => total + pick(row), 0));

    return {
      rows,
      summary: {
        // Exclude VAT from the NET SALES card: sum of sales before tax.
        net_sales: sum((row) => row.sales_before_tax),
        net_returns: sum((row) => row.net_returns),
        net_tax: sum((row) => row.net_tax),
        final_net: sum((row) => row.final_net),
      },
    };
  }

  /** Daily sales and returns with their VAT amounts. Values include VAT. */
  async getSalesWithVatReport(query: DayWiseReportQuery): Promise<SalesWithVatReport> {
    const round2 = (value: number) => Math.round(value * 100) / 100;
    const invoices = await this.reportInvoiceQuery(query, ['POS', 'ERP', 'INV-RET'])
      .orderBy('invoice.created_at', 'ASC')
      .getMany();

    const days = new Map<string, {
      salesValue: number;
      salesVat: number;
      returnValue: number;
      returnVat: number;
    }>();
    for (const invoice of invoices) {
      const date = invoice.created_at;
      const key = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
      ].join('-');
      const day = days.get(key) ?? { salesValue: 0, salesVat: 0, returnValue: 0, returnVat: 0 };
      if (invoice.invoice_type === 'INV-RET') {
        day.returnValue += invoice.grand_total;
        day.returnVat += invoice.tax_amount;
      } else {
        day.salesValue += invoice.grand_total;
        day.salesVat += invoice.tax_amount;
      }
      days.set(key, day);
    }

    const rows: SalesWithVatReportRow[] = [...days.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, day]) => ({
        date,
        sales_value: round2(day.salesValue),
        sales_vat: round2(day.salesVat),
        return_value: round2(day.returnValue),
        return_vat: round2(day.returnVat),
      }));

    const sum = (pick: (row: SalesWithVatReportRow) => number) =>
      round2(rows.reduce((total, row) => total + pick(row), 0));

    return {
      rows,
      summary: {
        sales_value: sum((row) => row.sales_value),
        sales_vat: sum((row) => row.sales_vat),
        return_value: sum((row) => row.return_value),
        return_vat: sum((row) => row.return_vat),
      },
    };
  }

  /** Invoice list behind one report cell or card. */
  async getDayWiseReportDetails(query: DayWiseReportDetailsQuery): Promise<DayWiseReportInvoice[]> {
    const types =
      query.kind === 'returns'
        ? ['INV-RET']
        : query.kind === 'sales'
          ? ['POS', 'ERP']
          : ['POS', 'ERP', 'INV-RET'];
    const invoices = await this.reportInvoiceQuery(query, types)
      .orderBy('invoice.created_at', 'DESC')
      .getMany();
    return invoices.map((header) => ({
      id: header.id,
      invoice_number: header.invoice_number,
      invoice_type: header.invoice_type,
      created_at: header.created_at.toISOString(),
      customer_name:
        header.customer_name ?? (header.customer_id ? 'Customer' : WALK_IN_CUSTOMER),
      cashier_id: header.cashier_id,
      cashier_name_en: header.cashier_name_en,
      cashier_name_ar: header.cashier_name_ar,
      branch_id: header.branch_id,
      branch_name_en: header.branch_name_en,
      branch_name_ar: header.branch_name_ar,
      invoice_reference: header.invoice_reference,
      return_reason: header.return_reason,
      subtotal: header.subtotal,
      tax_amount: header.tax_amount,
      grand_total: header.grand_total,
      paid_status: header.paid_status,
      payment_method: header.payment_method,
    }));
  }

  private async hydrateInvoices(headers: InvoiceEntity[]): Promise<Invoice[]> {
    if (headers.length === 0) return [];

    const saleIds = headers.filter((h) => h.invoice_type !== 'INV-RET').map((h) => h.id);
    const returnIds = headers.filter((h) => h.invoice_type === 'INV-RET').map((h) => h.id);

    const [saleLines, returnLines] = await Promise.all([
      saleIds.length > 0
        ? this.details.find({ where: { invoice_id: In(saleIds) }, order: { line_number: 'ASC' } })
        : Promise.resolve([]),
      returnIds.length > 0
        ? this.returnDetails.find({
            where: { invoice_id: In(returnIds) },
            order: { line_number: 'ASC' },
          })
        : Promise.resolve([]),
    ]);

    const saleLinesByInvoice = new Map<number, InvoiceDetailEntity[]>();
    for (const line of saleLines) {
      const group = saleLinesByInvoice.get(line.invoice_id);
      if (group) group.push(line);
      else saleLinesByInvoice.set(line.invoice_id, [line]);
    }

    const returnLinesByInvoice = new Map<number, InvoiceReturnDetailEntity[]>();
    for (const line of returnLines) {
      const group = returnLinesByInvoice.get(line.invoice_id);
      if (group) group.push(line);
      else returnLinesByInvoice.set(line.invoice_id, [line]);
    }

    const contexts = await this.contextByInvoice(headers);
    const returnedSaleIds = new Set<number>();
    if (saleIds.length > 0) {
      const returnHeaders = await this.invoices.find({
        where: { invoice_type: 'INV-RET', original_invoice_id: In(saleIds) },
        select: { original_invoice_id: true },
      });
      for (const ret of returnHeaders) {
        if (ret.original_invoice_id !== null) returnedSaleIds.add(ret.original_invoice_id);
      }
    }

    return headers.map((header) => {
      const record =
        header.invoice_type === 'INV-RET'
          ? this.toRecord(header, returnLinesByInvoice.get(header.id) ?? [], contexts.get(header.id) ?? null)
          : this.toRecord(header, saleLinesByInvoice.get(header.id) ?? [], contexts.get(header.id) ?? null);
      record.has_returns = returnedSaleIds.has(header.id);
      return record;
    });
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

  /** Company, branch and customer details per invoice id. */
  private async contextByInvoice(headers: InvoiceEntity[]): Promise<Map<number, InvoiceContext>> {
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
      branchIds.length > 0 ? this.branchService.findWithCompanyByIds(branchIds) : Promise.resolve([]),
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
    const result = new Map<number, InvoiceContext>();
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

  async findOne(id: number): Promise<Invoice> {
    const header = await this.invoices.findOneBy({ id });
    if (!header) {
      throw new NotFoundException(`Invoice ${id} was not found`);
    }
    const context = (await this.contextByInvoice([header])).get(header.id) ?? null;
    if (header.invoice_type === 'INV-RET') {
      const lines = await this.returnDetails.find({
        where: { invoice_id: id },
        order: { line_number: 'ASC' },
      });
      const record = this.toRecord(header, lines, context);
      record.has_returns = false;
      return record;
    }
    const lines = await this.details.find({
      where: { invoice_id: id },
      order: { line_number: 'ASC' },
    });
    const record = this.toRecord(header, lines, context);
    record.has_returns = await this.invoices.exists({
      where: { invoice_type: 'INV-RET', original_invoice_id: id },
    });
    return record;
  }

  /**
   * Returns a sale invoice together with per-line remaining returnable quantities
   * computed from all previously posted `INV-RET` documents.
   */
  async getReturnableInvoice(id: number): Promise<ReturnableInvoice> {
    const header = await this.invoices.findOneBy({ id });
    if (!header) {
      throw new NotFoundException(`Invoice ${id} was not found`);
    }
    if (header.invoice_type === 'INV-RET') {
      throw new BadRequestException('Cannot return a return invoice');
    }

    const originalLines = await this.details.find({
      where: { invoice_id: id },
      order: { line_number: 'ASC' },
    });
    const prior = await this.sumPriorReturns(id);

    // Units per product, so the UI can offer pieces, cartons, or both.
    const productIds = [...new Set(originalLines.map((line) => line.product_id))];
    const productRows =
      productIds.length > 0
        ? await this.dataSource.getRepository(Product).find({
            where: { id: In(productIds) },
            relations: { units: { unit: true } },
          })
        : [];
    const productById = new Map(productRows.map((product) => [product.id, product]));

    const context = (await this.contextByInvoice([header])).get(header.id) ?? null;
    const invoice = this.toRecord(header, originalLines, context);
    const lines: ReturnableInvoiceLine[] = originalLines.map((line) => {
      const soldFactor = line.conversion_factor > 0 ? line.conversion_factor : 1;
      const soldMilli = toMilli(line.quantity);
      const soldBaseMilli = Math.round(soldMilli * soldFactor);
      const returnedBaseMilli = this.priorBaseMilli(prior, line.id);
      const returnedMilli = Math.round(returnedBaseMilli / soldFactor);
      const remainingMilli = Math.max(0, soldMilli - returnedMilli);
      const remainingBaseMilli = Math.max(0, soldBaseMilli - returnedBaseMilli);
      const refundedGrossCents = prior.grossCentsByDetail.get(line.id) ?? 0;

      return {
        original_detail_id: line.id,
        line_number: line.line_number,
        unit_id: line.unit_id ?? null,
        unit_code: line.unit,
        conversion_factor: soldFactor,
        base_quantity: fromMilli(soldBaseMilli),
        base_already_returned: fromMilli(returnedBaseMilli),
        base_remaining_quantity: fromMilli(remainingBaseMilli),
        return_units: this.buildReturnUnits(productById.get(line.product_id), line.unit_price, soldFactor, line),
        product: {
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
        },
        sold_quantity: line.quantity,
        already_returned: fromMilli(returnedMilli),
        remaining_quantity: fromMilli(remainingMilli),
        unit_price: line.unit_price,
        vat_rate: line.vat_rate,
        discount_amount: line.discount_amount,
        net_amount: line.net_amount,
        tax_amount: line.tax_amount,
        line_total: line.line_total,
        already_refunded_gross: fromCents(refundedGrossCents),
      };
    });

    return { invoice, lines };
  }

  async create(dto: CreateInvoiceDto): Promise<Invoice> {
    const idempotencyKey = dto.idempotency_key?.trim() || null;

    // A retry after a lost response must not create a second sale. The first
    // invoice that used this key is returned as-is, stock untouched.
    if (idempotencyKey) {
      const existing = await this.findByidempotencyKey(idempotencyKey);
      if (existing) return this.findOne(existing.id);
    }

    const salesman = await this.salesmanService.findOneOrFail(dto.salesman_id);
    const branch = await this.branchService.findOneWithCompanyOrFail(salesman.branch_id);
    const company = branch.company;
    const priced = await this.priceInvoice(dto);

    for (const [productId, quantity] of priced.stockNeeded) {
      await this.catalogService.assertStockAvailable(productId, quantity);
    }

    const createdAt = new Date();

    // Compute totals once and reuse for both the header and the transaction rows.
    const totals = this.totalsSnapshot(priced);
    const subtotal = totals.subtotal;
    const taxAmount = totals.tax_amount;
    const grandTotal = totals.grand_total;

    const detailRows = this.buildDetailRows(priced.pricedLines);

    // Cost price of invoice items from the selected unit/product cost.
    const costPriceTotal = priced.pricedLines.reduce(
      (sum, line) => sum + line.unitCost * line.quantity,
      0,
    );

    // A due (credit) sale debits the receivable instead of cash, so it posts a
    // separate set of legs from the "Credit Sales" parent.
    const isCreditSale = dto.paid_status === 'Due';
    const transactionType = isCreditSale ? 'Credit Sales' : 'Cash Sales';

    // Load account links once, outside the write transaction.
    const linkByChild = await this.loadAccountLinks(this.dataSource.manager, transactionType);

    // Stock, header and lines commit together: a half-written sale cannot leak.
    try {
      const invoiceId = await this.runLockedTransaction(
        this.invoiceNumberLockName(createdAt, branch.id),
        async (manager) => {
          // The number is read while the per-branch/day lock is held, so two
          // parallel sales can never pick the same invoice number.
          const invoiceNumber = await this.nextInvoiceNumber(manager, createdAt, branch.id);
          const header: Omit<InvoiceEntity, 'id'> = {
            invoice_number: invoiceNumber,
            invoice_type: dto.invoice_type,
            idempotency_key: idempotencyKey,
            paid_status: dto.paid_status ?? null,
            original_invoice_id: null,
            invoice_reference: null,
            return_reason: null,
            created_at: createdAt,
            customer_id: dto.customer_id?.trim() || null,
            customer_name: dto.customer_name?.trim() || null,
            ...this.salesSnapshot(salesman, branch, company),
            ...totals,
            qr_code_data: this.buildQrPayload(createdAt, priced, company),
            ...this.emptyZatcaState(),
          };

          for (const [productId, quantity] of priced.stockNeeded) {
            await this.catalogService.decreaseStock(productId, quantity, manager);
          }
          const savedHeader = await manager.getRepository(InvoiceEntity).save(header);
          const rows = detailRows.map((row) => ({ ...row, invoice_id: savedHeader.id }));
          await manager.getRepository(InvoiceDetailEntity).insert(rows);

          // Trigger: write accounting transaction details from account_links. Paid
          // sales post to cash; due sales post to the customer receivable.
          const txTotals = {
            transactionDate: createdAt.toISOString().slice(0, 10),
            invoiceNumber,
            subtotal,
            taxAmount,
            grandTotal,
            costPriceTotal,
          };
          const txRows = isCreditSale
            ? this.buildCreditSalesTransactionRows(linkByChild, txTotals)
            : this.buildSalesTransactionRows(linkByChild, txTotals);
          await manager.getRepository(AccountTransactionDetail).insert(txRows);

          // Customer balance ledger: record how this invoice affects the customer.
          const isReturnInvoice = (dto.invoice_type as string) === 'INV-RET';
          const cbCustomerId =
            dto.customer_id && /^\d+$/.test(dto.customer_id.trim())
              ? Number(dto.customer_id.trim())
              : null;
          const cbTransactionType = isReturnInvoice
            ? isCreditSale
              ? 'RET Credit Sale'
              : 'RET Cash Sale'
            : isCreditSale
              ? 'INV Credit Sale'
              : 'INV Case Sale';
          const cbCommon = {
            branch_id: branch.id,
            salesman_id: salesman.id,
            customer_id: cbCustomerId,
            transaction_type: cbTransactionType as CustomerBalanceTransactionType,
            transaction_number: invoiceNumber,
            transaction_date: createdAt.toISOString().slice(0, 10),
            remarks: null,
          };
          const cbRepo = manager.getRepository(CustomerBalance);
          if (isCreditSale) {
            if (isReturnInvoice) {
              await cbRepo.insert({ ...cbCommon, debit: 0, credit: grandTotal });
            } else {
              await cbRepo.insert({ ...cbCommon, debit: grandTotal, credit: 0 });
            }
          } else if (isReturnInvoice) {
            await cbRepo.insert({ ...cbCommon, debit: 0, credit: grandTotal });
            await cbRepo.insert({ ...cbCommon, debit: grandTotal, credit: 0 });
          } else {
            await cbRepo.insert({ ...cbCommon, debit: grandTotal, credit: 0 });
            await cbRepo.insert({ ...cbCommon, debit: 0, credit: grandTotal });
          }

          return savedHeader.id;
        },
      );
      return this.findOne(invoiceId);
    } catch (error) {
      // Two requests with the same key can pass the check above together. One
      // commits; the other rolls back (stock too) and returns that invoice.
      // The lookup runs on any error because a lost race can fail on either
      // the key or the invoice number.
      if (idempotencyKey) {
        const existing = await this.findByidempotencyKey(idempotencyKey);
        if (existing) return this.findOne(existing.id);
      }
      throw error;
    }
  }

  /** Invoice already saved with this client request id, if any. */
  private findByidempotencyKey(key: string): Promise<InvoiceEntity | null> {
    return this.invoices.findOne({ where: { idempotency_key: key } });
  }

  /**
   * Creates an `INV-RET` credit/return invoice against an existing POS/ERP sale.
   * Refund prices and VAT rates come strictly from the original invoice snapshot,
   * never from the current catalog, and remaining quantities are validated under
   * a row lock on the original invoice so concurrent returns cannot over-return.
   */
  async createReturn(dto: CreateInvoiceReturnDto): Promise<Invoice> {
    const salesman = await this.salesmanService.findOneOrFail(dto.salesman_id);
    const branch = await this.branchService.findOneWithCompanyOrFail(salesman.branch_id);
    const company = branch.company;

    // Merge duplicate detail IDs in case a caller passes the same line twice.
    // A line keeps one unit per return document, so each line stays one row.
    const requestedByDetail = new Map<number, Map<number | null, number>>();
    for (const item of dto.items) {
      const unitKey = item.return_unit_id ?? null;
      const byUnit =
        requestedByDetail.get(item.original_detail_id) ?? new Map<number | null, number>();
      byUnit.set(unitKey, (byUnit.get(unitKey) ?? 0) + toMilli(item.return_quantity));
      requestedByDetail.set(item.original_detail_id, byUnit);
    }

    const createdAt = new Date();

    const returnInvoiceId = await this.runLockedTransaction(
      this.invoiceNumberLockName(createdAt, branch.id, 'RET'),
      async (manager) => {
      const invoiceNumber = await this.nextInvoiceNumber(manager, createdAt, branch.id, 'RET');
      const invoiceRepo = manager.getRepository(InvoiceEntity);
      const original = await invoiceRepo.findOne({
        where: { id: dto.original_invoice_id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!original) {
        throw new NotFoundException(`Invoice ${dto.original_invoice_id} was not found`);
      }
      if (original.invoice_type === 'INV-RET') {
        throw new BadRequestException('Cannot return a return invoice');
      }

      const originalLines = await manager.getRepository(InvoiceDetailEntity).find({
        where: { invoice_id: original.id },
        order: { line_number: 'ASC' },
      });
      const lineById = new Map(originalLines.map((line) => [line.id, line]));
      const prior = await this.sumPriorReturns(original.id, manager);

      // Units per product, so a line sold in CTN can be returned in PCS.
      const productIds = [...new Set(originalLines.map((line) => line.product_id))];
      const productRows =
        productIds.length > 0
          ? await manager.getRepository(Product).find({
              where: { id: In(productIds) },
              relations: { units: { unit: true } },
            })
          : [];
      const productById = new Map(productRows.map((product) => [product.id, product]));

      let subtotalCents = 0;
      let taxCents = 0;
      let discountCents = 0;
      let grandCents = 0;

      const stockToRestore = new Map<number, number>();
      const preparedRows: Array<Omit<InvoiceReturnDetailEntity, 'id' | 'invoice_id'>> = [];
      let lineNumber = 0;

      for (const [detailId, requestsByUnit] of requestedByDetail) {
        const orig = lineById.get(detailId);
        if (!orig) {
          throw new BadRequestException(
            `Invoice line ${detailId} does not belong to invoice ${original.invoice_number}`,
          );
        }
        if (requestsByUnit.size > 1) {
          throw new BadRequestException(
            `Return line ${detailId} was sent in more than one unit; use one unit per line`,
          );
        }

        const [requestedUnitId, requestedMilli] = [...requestsByUnit.entries()][0];
        const soldFactor = orig.conversion_factor > 0 ? orig.conversion_factor : 1;
        const returnUnit = this.resolveReturnUnit(
          productById.get(orig.product_id),
          requestedUnitId,
          orig,
        );

        // Every quantity check runs in base units, so 2 CTN sold and 5 PCS back is valid.
        const soldMilli = toMilli(orig.quantity);
        const soldBaseMilli = Math.round(soldMilli * soldFactor);
        const alreadyReturnedBaseMilli = this.priorBaseMilli(prior, detailId);
        const remainingBaseMilli = soldBaseMilli - alreadyReturnedBaseMilli;
        const returnBaseMilli = Math.round(requestedMilli * returnUnit.factor);

        if (returnBaseMilli <= 0 || returnBaseMilli > remainingBaseMilli) {
          throw new BadRequestException(
            `Return quantity (${fromMilli(returnBaseMilli)} base units) exceeds remaining returnable quantity (${fromMilli(Math.max(0, remainingBaseMilli))} base units) for ${orig.product_name_en}`,
          );
        }

        // Convert back to the sold unit: the refund formula stays exactly the same.
        const returnMilli = Math.round(returnBaseMilli / soldFactor);

        const origGrossCents = toCents(orig.line_total);
        const alreadyRefundedCents = prior.grossCentsByDetail.get(detailId) ?? 0;
        const origDiscountCents = toCents(orig.discount_amount);
        const alreadyDiscountCents = prior.discountCentsByDetail.get(detailId) ?? 0;

        // Returning the full remaining line settles exact remaining cents to avoid rounding drift.
        const refundGrossCents =
          returnBaseMilli === remainingBaseMilli
            ? Math.max(0, origGrossCents - alreadyRefundedCents)
            : Math.round((origGrossCents * returnMilli) / soldMilli);
        const refundDiscountCents =
          returnBaseMilli === remainingBaseMilli
            ? Math.max(0, origDiscountCents - alreadyDiscountCents)
            : Math.round((origDiscountCents * returnMilli) / soldMilli);

        const { netCents, taxCents: lineTaxCents } = splitInclusiveVat(
          refundGrossCents,
          orig.vat_rate,
        );

        subtotalCents += netCents;
        taxCents += lineTaxCents;
        grandCents += refundGrossCents;
        discountCents += refundDiscountCents;

        const returnQty = fromMilli(requestedMilli);
        const baseReturnQty = fromMilli(returnBaseMilli);
        stockToRestore.set(
          orig.product_id,
          (stockToRestore.get(orig.product_id) ?? 0) + baseReturnQty,
        );

        preparedRows.push({
          original_detail_id: orig.id,
          line_number: ++lineNumber,
          product_id: orig.product_id,
          product_name_en: orig.product_name_en,
          product_name_ar: orig.product_name_ar,
          barcode: orig.barcode,
          sku: orig.sku,
          category_id: orig.category_id,
          unit_id: returnUnit.unitId,
          unit: returnUnit.code,
          conversion_factor: returnUnit.factor,
          quantity: orig.quantity,
          base_quantity: orig.base_quantity > 0 ? orig.base_quantity : orig.quantity,
          unit_price: returnUnit.price,
          vat_rate: orig.vat_rate,
          discount_amount: fromCents(refundDiscountCents),
          line_total: fromCents(refundGrossCents),
          net_amount: fromCents(netCents),
          tax_amount: fromCents(lineTaxCents),
          return_quantity: returnQty,
          base_return_quantity: baseReturnQty,
        });
      }

      const paidStatus = dto.paid_status ?? original.paid_status ?? 'Paid';
      const paymentInput =
        dto.payment ??
        (paidStatus === 'Due'
          ? { method: 'cash' as const, cash_tendered: 0 }
          : original.payment_method === 'card'
            ? { method: 'card' as const }
            : { method: 'cash' as const, cash_tendered: fromCents(grandCents) });
      const payment = this.buildPayment(paymentInput, grandCents, paidStatus);

      // Restore shelf stock (in base units) inside the transaction.
      let costPriceTotal = 0;
      for (const row of preparedRows) {
        const product = productById.get(row.product_id);
        if (product) {
          const matchedUnit = row.unit_id
            ? product.units?.find((u) => u.unit_id === row.unit_id)
            : undefined;
          costPriceTotal += matchedUnit
            ? matchedUnit.cost_price * row.return_quantity
            : (product.cost_price ?? 0) * row.base_return_quantity;
        }
      }
      for (const [productId, quantity] of stockToRestore) {
        if (productById.has(productId)) {
          await this.catalogService.increaseStock(productId, quantity, manager);
        }
      }

      const subtotal = fromCents(subtotalCents);
      const taxAmount = fromCents(taxCents);
      const grandTotal = fromCents(grandCents);

      const header: Omit<InvoiceEntity, 'id'> = {
        invoice_number: invoiceNumber,
        invoice_type: 'INV-RET',
        idempotency_key: null,
        paid_status: paidStatus,
        original_invoice_id: original.id,
        invoice_reference: original.invoice_number,
        return_reason: dto.return_reason?.trim() || null,
        created_at: createdAt,
        customer_id: original.customer_id,
        customer_name: original.customer_name,
        ...this.salesSnapshot(salesman, branch, company),
        subtotal,
        tax_amount: taxAmount,
        discount_amount: fromCents(discountCents),
        grand_total: grandTotal,
        payment_method: payment.method,
        cash_tendered: payment.cash_tendered ?? null,
        cash_change: payment.cash_change ?? null,
        cash_amount: payment.cash_amount ?? null,
        card_amount: payment.card_amount ?? null,
        card_ref: payment.card_ref ?? null,
        qr_code_data: buildZatcaQrPayload({
          sellerName: company.name,
          vatNumber: company.vat_number,
          timestamp: createdAt.toISOString(),
          total: grandTotal,
          vatTotal: taxAmount,
        }),
        ...this.emptyZatcaState(),
      };

      const savedHeader = await invoiceRepo.save(header);
      const rows = preparedRows.map((row) => ({ ...row, invoice_id: savedHeader.id }));
      await manager.getRepository(InvoiceReturnDetailEntity).insert(rows);

      await this.postReturnAccounting(manager, {
        createdAt,
        invoiceNumber,
        paidStatus,
        subtotal,
        taxAmount,
        grandTotal,
        costPriceTotal: Math.round(costPriceTotal * 100) / 100,
      });

      // Customer balance ledger: record how this return affects the customer.
      const cbCustomerId =
        original.customer_id && /^\d+$/.test(original.customer_id.trim())
          ? Number(original.customer_id.trim())
          : null;
      const cbIsCredit = paidStatus === 'Due';
      const cbCommon = {
        branch_id: branch.id,
        salesman_id: salesman.id,
        customer_id: cbCustomerId,
        transaction_type: (cbIsCredit ? 'RET Credit Sale' : 'RET Cash Sale') as CustomerBalanceTransactionType,
        transaction_number: invoiceNumber,
        transaction_date: createdAt.toISOString().slice(0, 10),
        remarks: null,
      };
      const cbRepo = manager.getRepository(CustomerBalance);
      if (cbIsCredit) {
        await cbRepo.insert({ ...cbCommon, debit: 0, credit: grandTotal });
      } else {
        await cbRepo.insert({ ...cbCommon, debit: 0, credit: grandTotal });
        await cbRepo.insert({ ...cbCommon, debit: grandTotal, credit: 0 });
      }

      return savedHeader.id;
      },
    );
    return this.findOne(returnInvoiceId);
  }

  /**
   * Picks the unit a return is given in. Without `return_unit_id` the sold unit
   * is used, so older callers keep their exact previous behaviour.
   */
  private resolveReturnUnit(
    product: Product | undefined,
    requestedUnitId: number | null,
    orig: InvoiceDetailEntity,
  ): { unitId: number | null; code: string; factor: number; price: number } {
    const soldFactor = orig.conversion_factor > 0 ? orig.conversion_factor : 1;
    const soldUnit = {
      unitId: orig.unit_id ?? null,
      code: orig.unit,
      factor: soldFactor,
      price: orig.unit_price,
    };
    if (requestedUnitId === null || requestedUnitId === orig.unit_id) {
      return soldUnit;
    }

    const configured = product?.units?.find((unit) => unit.unit_id === requestedUnitId);
    if (!configured) {
      throw new BadRequestException(
        `Unit ${requestedUnitId} is not configured for ${orig.product_name_en}`,
      );
    }
    const factor = configured.conversion_factor > 0 ? configured.conversion_factor : 1;
    return {
      unitId: configured.unit_id,
      code: configured.unit?.code ?? String(configured.unit_id),
      factor,
      price: Math.round(((orig.unit_price * factor) / soldFactor) * 100) / 100,
    };
  }

  /** Units a sold line can be returned in, smallest first. */
  private buildReturnUnits(
    product: Product | undefined,
    unitPrice: number,
    soldFactor: number,
    line: InvoiceDetailEntity,
  ): ReturnUnitOption[] {
    const options: ReturnUnitOption[] = [];
    const seen = new Set<number>();
    for (const record of product?.units ?? []) {
      if (seen.has(record.unit_id)) continue;
      seen.add(record.unit_id);
      const factor = record.conversion_factor > 0 ? record.conversion_factor : 1;
      options.push({
        unit_id: record.unit_id,
        code: record.unit?.code ?? String(record.unit_id),
        name_en: record.unit?.name_en ?? record.unit?.code ?? '',
        name_ar: record.unit?.name_ar ?? record.unit?.code ?? '',
        conversion_factor: factor,
        allow_fraction: record.unit?.allow_fraction ?? false,
        price:
          factor === soldFactor
            ? unitPrice
            : Math.round(((unitPrice * factor) / soldFactor) * 100) / 100,
      });
    }
    // The sold unit stays returnable even if it was removed from the product.
    if (line.unit_id !== null && line.unit_id !== undefined && !seen.has(line.unit_id)) {
      options.push({
        unit_id: line.unit_id,
        code: line.unit,
        name_en: line.unit,
        name_ar: line.unit,
        conversion_factor: soldFactor,
        allow_fraction: false,
        price: unitPrice,
      });
    }
    return options.sort((a, b) => a.conversion_factor - b.conversion_factor);
  }

  /** Base-unit quantity already returned for one sale line, in milli-units. */
  private priorBaseMilli(
    prior: { baseQtyMilliByDetail: Map<number, number> },
    detailId: number,
  ): number {
    return prior.baseQtyMilliByDetail.get(detailId) ?? 0;
  }

  private async sumPriorReturns(
    originalInvoiceId: number,
    manager = this.dataSource.manager,
  ): Promise<{
    qtyMilliByDetail: Map<number, number>;
    baseQtyMilliByDetail: Map<number, number>;
    grossCentsByDetail: Map<number, number>;
    discountCentsByDetail: Map<number, number>;
  }> {
    const priorRows = await manager
      .getRepository(InvoiceReturnDetailEntity)
      .createQueryBuilder('ret')
      .innerJoin('ret.invoice', 'inv')
      .where('inv.original_invoice_id = :originalInvoiceId', { originalInvoiceId })
      .getMany();

    const qtyMilliByDetail = new Map<number, number>();
    const baseQtyMilliByDetail = new Map<number, number>();
    const grossCentsByDetail = new Map<number, number>();
    const discountCentsByDetail = new Map<number, number>();

    for (const row of priorRows) {
      const rowFactor = row.conversion_factor > 0 ? row.conversion_factor : 1;
      qtyMilliByDetail.set(
        row.original_detail_id,
        (qtyMilliByDetail.get(row.original_detail_id) ?? 0) + toMilli(row.return_quantity),
      );
      // Rows written before base quantities existed still convert correctly.
      const baseMilli =
        row.base_return_quantity > 0
          ? toMilli(row.base_return_quantity)
          : Math.round(toMilli(row.return_quantity) * rowFactor);
      baseQtyMilliByDetail.set(
        row.original_detail_id,
        (baseQtyMilliByDetail.get(row.original_detail_id) ?? 0) + baseMilli,
      );
      grossCentsByDetail.set(
        row.original_detail_id,
        (grossCentsByDetail.get(row.original_detail_id) ?? 0) + toCents(row.line_total),
      );
      discountCentsByDetail.set(
        row.original_detail_id,
        (discountCentsByDetail.get(row.original_detail_id) ?? 0) + toCents(row.discount_amount),
      );
    }

    return { qtyMilliByDetail, baseQtyMilliByDetail, grossCentsByDetail, discountCentsByDetail };
  }

  private async postReturnAccounting(
    manager: ReturnType<DataSource['createEntityManager']>,
    entry: {
      createdAt: Date;
      invoiceNumber: string;
      paidStatus: 'Paid' | 'Due';
      subtotal: number;
      taxAmount: number;
      grandTotal: number;
      costPriceTotal: number;
    },
  ): Promise<void> {
    const parent = entry.paidStatus === 'Due' ? 'Credit Sales Return' : 'Cash Sales Return';
    const accountLinks = await manager
      .getRepository(AccountLink)
      .find({ where: { parent } });
    const linkByChild = new Map(accountLinks.map((link) => [link.child, link.account_code ?? '']));
    const transactionDate = entry.createdAt.toISOString().slice(0, 10);

    const txRows =
      entry.paidStatus === 'Due'
        ? [
            {
              date: transactionDate,
              transaction_type: parent,
              transaction_sub_type: 'A/R-Credit',
              account_code: linkByChild.get('A/R-Credit') ?? '',
              debit: 0,
              credit: entry.grandTotal,
              transaction_ref_no: entry.invoiceNumber,
            },
            {
              date: transactionDate,
              transaction_type: parent,
              transaction_sub_type: 'Sales-Debit',
              account_code: linkByChild.get('Sales-Debit') ?? '',
              debit: entry.subtotal,
              credit: 0,
              transaction_ref_no: entry.invoiceNumber,
            },
            {
              date: transactionDate,
              transaction_type: parent,
              transaction_sub_type: 'VAT Receivable',
              account_code: linkByChild.get('VAT Receivable') ?? '',
              debit: entry.taxAmount,
              credit: 0,
              transaction_ref_no: entry.invoiceNumber,
            },
            {
              date: transactionDate,
              transaction_type: parent,
              transaction_sub_type: 'Stock-Debit',
              account_code: linkByChild.get('Stock-Debit') ?? '',
              debit: entry.costPriceTotal,
              credit: 0,
              transaction_ref_no: entry.invoiceNumber,
            },
            {
              date: transactionDate,
              transaction_type: parent,
              transaction_sub_type: 'COS-Credit',
              account_code: linkByChild.get('COS-Credit') ?? '',
              debit: 0,
              credit: entry.costPriceTotal,
              transaction_ref_no: entry.invoiceNumber,
            },
          ]
        : [
            {
              date: transactionDate,
              transaction_type: parent,
              transaction_sub_type: 'Sales-Debit',
              account_code: linkByChild.get('Sales-Debit') ?? '',
              debit: entry.subtotal,
              credit: 0,
              transaction_ref_no: entry.invoiceNumber,
            },
            {
              date: transactionDate,
              transaction_type: parent,
              transaction_sub_type: 'VAT Receivable',
              account_code: linkByChild.get('VAT Receivable') ?? '',
              debit: entry.taxAmount,
              credit: 0,
              transaction_ref_no: entry.invoiceNumber,
            },
            {
              date: transactionDate,
              transaction_type: parent,
              transaction_sub_type: 'Cash/Bank',
              account_code: linkByChild.get('Cash/Bank') ?? '',
              debit: 0,
              credit: entry.grandTotal,
              transaction_ref_no: entry.invoiceNumber,
            },
            {
              date: transactionDate,
              transaction_type: parent,
              transaction_sub_type: 'Stock-Debit',
              account_code: linkByChild.get('Stock-Debit') ?? '',
              debit: entry.costPriceTotal,
              credit: 0,
              transaction_ref_no: entry.invoiceNumber,
            },
            {
              date: transactionDate,
              transaction_type: parent,
              transaction_sub_type: 'COS-Debit',
              account_code: linkByChild.get('COS-Debit') ?? '',
              debit: 0,
              credit: entry.costPriceTotal,
              transaction_ref_no: entry.invoiceNumber,
            },
          ];

    await manager.getRepository(AccountTransactionDetail).insert(txRows);
  }

  /**
   * Re-prices a saved POS sale from the catalog. The invoice number and sale
   * time never change; only the cart, the salesman and the payment can.
   * Stock moves by the difference between the old and new quantities, so an
   * unchanged edit touches no stock at all.
   */
  async update(id: number, dto: UpdateInvoiceDto): Promise<Invoice> {
    const salesman = await this.salesmanService.findOneOrFail(dto.salesman_id);
    const branch = await this.branchService.findOneWithCompanyOrFail(salesman.branch_id);
    const company = branch.company;
    const priced = await this.priceInvoice(dto);
    const detailRows = this.buildDetailRows(priced.pricedLines);
    const totals = this.totalsSnapshot(priced);
    // Cost price of invoice items from the selected unit/product cost.
    const costPriceTotal = priced.pricedLines.reduce(
      (sum, line) => sum + line.unitCost * line.quantity,
      0,
    );

    const savedId = await this.dataSource.transaction(async (manager) => {
      const invoices = manager.getRepository(InvoiceEntity);
      const header = await invoices.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!header) {
        throw new NotFoundException(`Invoice ${id} was not found`);
      }
      if (header.invoice_type !== 'POS' && header.invoice_type !== 'ERP') {
        throw new BadRequestException('Only POS and ERP invoices can be edited');
      }
      if (header.zatca_status === 'VERIFIED') {
        throw new BadRequestException('A ZATCA verified invoice cannot be edited');
      }
      const hasReturns = await manager.getRepository(InvoiceEntity).exists({
        where: { invoice_type: 'INV-RET', original_invoice_id: id },
      });
      if (hasReturns) {
        throw new BadRequestException('An invoice with returns cannot be edited');
      }

      const soldBefore = new Map<number, number>();
      const previous = await manager
        .getRepository(InvoiceDetailEntity)
        .find({ where: { invoice_id: id } });
      for (const line of previous) {
        const prevBaseQty =
          line.base_quantity > 0 ? line.base_quantity : line.quantity * (line.conversion_factor || 1);
        soldBefore.set(line.product_id, (soldBefore.get(line.product_id) ?? 0) + prevBaseQty);
      }

      const touchedProducts = new Set([...soldBefore.keys(), ...priced.stockNeeded.keys()]);
      for (const productId of touchedProducts) {
        const delta =
          (priced.stockNeeded.get(productId) ?? 0) - (soldBefore.get(productId) ?? 0);
        if (delta > 0) {
          await this.catalogService.decreaseStock(productId, delta, manager);
        } else if (delta < 0) {
          await this.catalogService.increaseStock(productId, -delta, manager);
        }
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
      // The QR code stays signed against the original sale time and number.
      header.qr_code_data = this.buildQrPayload(header.created_at, priced, company);
      const savedHeader = await invoices.save(header);

      await manager.getRepository(InvoiceDetailEntity).delete({ invoice_id: id });
      const rows = detailRows.map((row) => ({ ...row, invoice_id: id }));
      await manager.getRepository(InvoiceDetailEntity).insert(rows);

      // Keep the accounting transaction rows in step with the edited sale by
      // updating the rows written when the invoice was created. Each row keeps
      // its id (and created_at); only the amounts, date and account are rewritten.
      const txRepo = manager.getRepository(AccountTransactionDetail);
      const isCreditSale = header.paid_status === 'Due';
      const linkByChild = await this.loadAccountLinks(
        manager,
        isCreditSale ? 'Credit Sales' : 'Cash Sales',
      );
      const txTotals = {
        transactionDate: header.created_at.toISOString().slice(0, 10),
        invoiceNumber: header.invoice_number,
        subtotal: totals.subtotal,
        taxAmount: totals.tax_amount,
        grandTotal: totals.grand_total,
        costPriceTotal,
      };
      const txRows = isCreditSale
        ? this.buildCreditSalesTransactionRows(linkByChild, txTotals)
        : this.buildSalesTransactionRows(linkByChild, txTotals);
      const existing = await txRepo.find({
        where: { transaction_ref_no: header.invoice_number },
      });
      // Match on the sub-type, the stable key of each leg of the entry.
      const matchBySubType = new Map(
        existing.map((row) => [row.transaction_sub_type ?? '', row]),
      );
      const updated: AccountTransactionDetail[] = [];
      const missing: Array<Partial<AccountTransactionDetail>> = [];
      for (const row of txRows) {
        const savedRow = matchBySubType.get(row.transaction_sub_type ?? '');
        if (!savedRow) {
          missing.push(row);
          continue;
        }
        savedRow.date = row.date ?? savedRow.date;
        savedRow.transaction_type = row.transaction_type ?? savedRow.transaction_type;
        savedRow.account_code = row.account_code ?? savedRow.account_code;
        savedRow.debit = row.debit ?? 0;
        savedRow.credit = row.credit ?? 0;
        updated.push(savedRow);
        matchBySubType.delete(row.transaction_sub_type ?? '');
      }
      if (updated.length > 0) {
        await txRepo.save(updated);
      }
      // A leg that was never posted (e.g. a legacy invoice) gets inserted, and
      // a leg that no longer belongs to the entry is removed, so the set stays
      // balanced at exactly one row per sub-type.
      if (missing.length > 0) {
        await txRepo.insert(missing);
      }
      if (matchBySubType.size > 0) {
        await txRepo.remove([...matchBySubType.values()]);
      }

      return savedHeader.id;
    });
    return this.findOne(savedId);
  }

  /**
   * Prices a cart from the catalog and validates its payment before any write.
   * Checkout and invoice editing share this so totals cannot drift apart.
   */
  private async priceInvoice(dto: InvoiceInput): Promise<PricedInvoice> {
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
        const unitCost = selectedUnit?.cost_price ?? product.cost_price ?? 0;
        const baseQuantity = fromMilli(Math.round(item.quantity * conversionFactor * 1000));

        const itemDiscountCents = toCents(item.discount_amount);
        const grossCents = Math.max(
          0,
          Math.round(unitPrice * item.quantity * 100) - itemDiscountCents,
        );
        return {
          product,
          unitId,
          unitCode,
          conversionFactor,
          unitPrice,
          unitCost,
          quantity: item.quantity,
          baseQuantity,
          itemDiscountCents,
          grossCents,
          productName,
        };
      }),
    );

    const stockNeeded = new Map<number, number>();
    for (const { product, baseQuantity } of lines) {
      stockNeeded.set(product.id, (stockNeeded.get(product.id) ?? 0) + baseQuantity);
    }

    const totalGrossCents = lines.reduce((sum, line) => sum + line.grossCents, 0);
    const orderDiscountCents = Math.min(toCents(dto.order_discount_amount), totalGrossCents);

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

    // Validate payment before mutating stock so a failed sale changes nothing.
    const payment = this.buildPayment(dto.payment, grandCents, dto.paid_status);

    return {
      pricedLines,
      stockNeeded,
      subtotalCents,
      taxCents,
      grandCents,
      discountCents,
      payment,
    };
  }

  /** Account code per sub-type for a transaction type's parent in `account_links`. */
  private async loadAccountLinks(
    manager: EntityManager,
    parent: 'Cash Sales' | 'Credit Sales' = 'Cash Sales',
  ): Promise<Map<string, string>> {
    const accountLinks = await manager
      .getRepository(AccountLink)
      .find({ where: { parent } });
    return new Map(accountLinks.map((link) => [link.child, link.account_code ?? '']));
  }

  /**
   * The double-entry rows for a sale, keyed off `account_links`. Used both when
   * an invoice is created and when it is edited, so the ledger always matches
   * the invoice header totals.
   */
  private buildSalesTransactionRows(
    linkByChild: Map<string, string>,
    totals: {
      transactionDate: string;
      invoiceNumber: string;
      subtotal: number;
      taxAmount: number;
      grandTotal: number;
      costPriceTotal: number;
    },
  ): Array<Partial<AccountTransactionDetail>> {
    return [
      {
        date: totals.transactionDate,
        transaction_type: 'Cash Sales',
        transaction_sub_type: 'Cash-Debit',
        account_code: linkByChild.get('Cash-Debit') ?? '',
        debit: totals.grandTotal,
        credit: 0,
        transaction_ref_no: totals.invoiceNumber,
      },
      {
        date: totals.transactionDate,
        transaction_type: 'Cash Sales',
        transaction_sub_type: 'Sales-Credit',
        account_code: linkByChild.get('Sales-Credit') ?? '',
        debit: 0,
        credit: totals.subtotal,
        transaction_ref_no: totals.invoiceNumber,
      },
      {
        date: totals.transactionDate,
        transaction_type: 'Cash Sales',
        transaction_sub_type: 'COS-Debit',
        account_code: linkByChild.get('COS-Debit') ?? '',
        debit: totals.costPriceTotal,
        credit: 0,
        transaction_ref_no: totals.invoiceNumber,
      },
      {
        date: totals.transactionDate,
        transaction_type: 'Cash Sales',
        transaction_sub_type: 'Stock-Credit',
        account_code: linkByChild.get('Stock-Credit') ?? '',
        debit: 0,
        credit: totals.costPriceTotal,
        transaction_ref_no: totals.invoiceNumber,
      },
      {
        date: totals.transactionDate,
        transaction_type: 'Cash Sales',
        transaction_sub_type: 'VAT Payable',
        account_code: linkByChild.get('VAT Payable') ?? '',
        debit: 0,
        credit: totals.taxAmount,
        transaction_ref_no: totals.invoiceNumber,
      },
    ];
  }

  /**
   * The double-entry rows for a due (credit) sale: the customer receivable is
   * debited instead of cash, and everything else mirrors a cash sale.
   */
  private buildCreditSalesTransactionRows(
    linkByChild: Map<string, string>,
    totals: {
      transactionDate: string;
      invoiceNumber: string;
      subtotal: number;
      taxAmount: number;
      grandTotal: number;
      costPriceTotal: number;
    },
  ): Array<Partial<AccountTransactionDetail>> {
    return [
      {
        date: totals.transactionDate,
        transaction_type: 'Credit Sales',
        transaction_sub_type: 'A/R-Debit',
        account_code: linkByChild.get('A/R-Debit') ?? '',
        debit: totals.grandTotal,
        credit: 0,
        transaction_ref_no: totals.invoiceNumber,
      },
      {
        date: totals.transactionDate,
        transaction_type: 'Credit Sales',
        transaction_sub_type: 'Sales-Credit',
        account_code: linkByChild.get('Sales-Credit') ?? '',
        debit: 0,
        credit: totals.subtotal,
        transaction_ref_no: totals.invoiceNumber,
      },
      {
        date: totals.transactionDate,
        transaction_type: 'Credit Sales',
        transaction_sub_type: 'COS-Debit',
        account_code: linkByChild.get('COS-Debit') ?? '',
        debit: totals.costPriceTotal,
        credit: 0,
        transaction_ref_no: totals.invoiceNumber,
      },
      {
        date: totals.transactionDate,
        transaction_type: 'Credit Sales',
        transaction_sub_type: 'Stock-Credit',
        account_code: linkByChild.get('Stock-Credit') ?? '',
        debit: 0,
        credit: totals.costPriceTotal,
        transaction_ref_no: totals.invoiceNumber,
      },
      {
        date: totals.transactionDate,
        transaction_type: 'Credit Sales',
        transaction_sub_type: 'VAT Payable',
        account_code: linkByChild.get('VAT Payable') ?? '',
        debit: 0,
        credit: totals.taxAmount,
        transaction_ref_no: totals.invoiceNumber,
      },
    ];
  }

  /** Snapshot columns that record who sold and from which branch. */
  private salesSnapshot(salesman: Salesman, branch: Branch, company: Company) {
    return {
      cashier_id: salesman.id,
      // The legacy snapshot columns are 120 chars wide; branch/salesman names are 180.
      cashier_name_en: salesman.name.slice(0, 120),
      cashier_name_ar: salesman.name.slice(0, 120),
      branch_id: salesman.branch_id,
      branch_name_en: branch.name.slice(0, 120),
      branch_name_ar: branch.name.slice(0, 120),
      // The company VAT number is the seller VAT shown on the receipt and QR code.
      vat_number: company.vat_number || BUSINESS.vatNumber,
    };
  }

  /** Totals and payment columns, recomputed on every save or edit. */
  private totalsSnapshot(priced: PricedInvoice) {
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

  private buildQrPayload(createdAt: Date, priced: PricedInvoice, company: Company): string {
    return buildZatcaQrPayload({
      sellerName: company.name,
      vatNumber: company.vat_number || BUSINESS.vatNumber,
      timestamp: createdAt.toISOString(),
      total: fromCents(priced.grandCents),
      vatTotal: fromCents(priced.taxCents),
    });
  }

  private buildDetailRows(
    pricedLines: PricedInvoice['pricedLines'],
  ): Array<Omit<InvoiceDetailEntity, 'id' | 'invoice_id'>> {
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

  /** MySQL named lock key for one branch/day/code sequence (max 64 chars). */
  private invoiceNumberLockName(
    date: Date,
    branchId: number,
    code: 'INV' | 'RET' = 'INV',
  ): string {
    return `invoice-number:${code}:${branchId}:${this.dayStamp(date)}`;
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
  private async nextInvoiceNumber(
    manager: EntityManager,
    date: Date,
    branchId: number,
    code: 'INV' | 'RET' = 'INV',
  ): Promise<string> {
    const day = this.dayStamp(date);
    // The sequence restarts for each branch on each day.
    const prefix = `${code}-${day}-B${branchId}-`;

    const last = await manager
      .getRepository(InvoiceEntity)
      .createQueryBuilder('invoice')
      .where('invoice.invoice_number LIKE :prefix', { prefix: `${prefix}%` })
      .orderBy('invoice.invoice_number', 'DESC')
      .getOne();

    const lastSequence = last ? Number(last.invoice_number.slice(prefix.length)) : 0;
    return `${prefix}${String(lastSequence + 1).padStart(4, '0')}`;
  }

  private buildPayment(
    payment: CreateInvoiceDto['payment'],
    grandCents: number,
    paidStatus?: CreateInvoiceDto['paid_status'],
  ): PaymentDetails {
    if (payment.method === 'cash') {
      // A due (credit) ERP invoice carries no cash tendered at posting time.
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

  /** A new invoice has not been sent to the ZATCA engine yet. */
  private emptyZatcaState() {
    return {
      zatca_status: null,
      zatca_unit_id: null,
      zatca_verified_at: null,
      zatca_invoice_hash: null,
      zatca_qr_code: null,
      zatca_message: null,
    };
  }

  /** Maps a header plus its stored lines back to the API invoice shape. */
  private toRecord(
    header: InvoiceEntity,
    lines: Array<Omit<InvoiceDetailEntity, 'id'> | Omit<InvoiceReturnDetailEntity, 'id'>>,
    context: InvoiceContext | null = null,
  ): Invoice {
    const orderedLines = [...lines].sort((a, b) => a.line_number - b.line_number);
    const items: InvoiceLine[] = orderedLines.map((line) => {
      const isReturnLine = 'return_quantity' in line;
      const lineQuantity = isReturnLine ? line.return_quantity : line.quantity;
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
      const baseQuantity = isReturnLine
        ? line.base_return_quantity > 0
          ? line.base_return_quantity
          : line.return_quantity * conversionFactor
        : line.base_quantity > 0
          ? line.base_quantity
          : line.quantity * conversionFactor;
      return {
        id: line.product_id,
        ...(isReturnLine
          ? {
              original_detail_id: line.original_detail_id,
              sold_quantity: line.quantity,
              return_quantity: line.return_quantity,
            }
          : {}),
        unit_id: line.unit_id ?? null,
        unit_code: line.unit,
        conversion_factor: conversionFactor,
        base_quantity: baseQuantity,
        product,
        quantity: lineQuantity,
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
      invoice_number: header.invoice_number,
      invoice_type: header.invoice_type,
      paid_status: header.paid_status,
      original_invoice_id: header.original_invoice_id,
      invoice_reference: header.invoice_reference,
      return_reason: header.return_reason,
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
      qr_code_data: header.qr_code_data,
      zatca_status: header.zatca_status,
      zatca_verified_at: header.zatca_verified_at
        ? header.zatca_verified_at.toISOString()
        : null,
      zatca_invoice_hash: header.zatca_invoice_hash,
      zatca_message: header.zatca_message,
    };
  }
}
