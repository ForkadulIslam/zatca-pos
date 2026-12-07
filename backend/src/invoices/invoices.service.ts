import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { BranchService } from '../branch/branch.service.js';
import type { Product as ProductRecord } from '../catalog/catalog.types.js';
import { CatalogService } from '../catalog/catalog.service.js';
import { BUSINESS } from '../common/business.js';
import { fromCents, splitInclusiveVat, toCents } from '../common/money.js';
import { SalesmanService } from '../salesman/salesman.service.js';
import type { Branch } from '../branch/branch.entity.js';
import type { CreateInvoiceDto, UpdateInvoiceDto } from './dto/create-invoice.dto.js';
import type { Salesman } from '../salesman/salesman.entity.js';
import { AccountLink } from '../account-links/account-link.entity.js';
import { AccountTransactionDetail } from '../account-transaction-details/account-transaction-detail.entity.js';
import { InvoiceDetailEntity } from './invoice-detail.entity.js';
import { InvoiceEntity } from './invoice.entity.js';
import type { Invoice, InvoiceLine, PaymentDetails } from './invoice.types.js';
import { buildZatcaQrPayload } from './zatca-qr.js';

/** Shown on receipts for anonymous sales (`customer_id` NULL). */
const WALK_IN_CUSTOMER = 'Walk-in Customer';

/** The parts of an invoice payload that decide its prices and payment. */
type InvoiceInput = Pick<CreateInvoiceDto, 'items' | 'order_discount_amount' | 'payment' | 'paid_status'>;

interface PricedLine {
  product: ProductRecord;
  quantity: number;
  itemDiscountCents: number;
  grossCents: number;
  orderShareCents: number;
  taxableCents: number;
  netCents: number;
  taxCents: number;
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

@Injectable()
export class InvoicesService {
  constructor(
    @InjectRepository(InvoiceEntity)
    private readonly invoices: Repository<InvoiceEntity>,
    @InjectRepository(InvoiceDetailEntity)
    private readonly details: Repository<InvoiceDetailEntity>,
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

  private async hydrateInvoices(headers: InvoiceEntity[]): Promise<Invoice[]> {
    if (headers.length === 0) return [];

    const lines = await this.details.find({
      where: { invoice_id: In(headers.map((header) => header.id)) },
      order: { line_number: 'ASC' },
    });
    const linesByInvoice = new Map<number, InvoiceDetailEntity[]>();
    for (const line of lines) {
      const group = linesByInvoice.get(line.invoice_id);
      if (group) group.push(line);
      else linesByInvoice.set(line.invoice_id, [line]);
    }

    return headers.map((header) => this.toRecord(header, linesByInvoice.get(header.id) ?? []));
  }

  async findOne(id: number): Promise<Invoice> {
    const header = await this.invoices.findOneBy({ id });
    if (!header) {
      throw new NotFoundException(`Invoice ${id} was not found`);
    }
    const lines = await this.details.find({
      where: { invoice_id: id },
      order: { line_number: 'ASC' },
    });
    return this.toRecord(header, lines);
  }

  async create(dto: CreateInvoiceDto): Promise<Invoice> {
    const salesman = await this.salesmanService.findOneOrFail(dto.salesman_id);
    const branch = await this.branchService.findOneOrFail(salesman.branch_id);
    const priced = await this.priceInvoice(dto);

    for (const [productId, quantity] of priced.stockNeeded) {
      await this.catalogService.assertStockAvailable(productId, quantity);
    }

    const createdAt = new Date();
    const invoiceNumber = await this.nextInvoiceNumber(createdAt);

    // Compute totals once and reuse for both the header and the transaction rows.
    const totals = this.totalsSnapshot(priced);
    const subtotal = totals.subtotal;
    const taxAmount = totals.tax_amount;
    const grandTotal = totals.grand_total;

    const header: Omit<InvoiceEntity, 'id'> = {
      invoice_number: invoiceNumber,
      invoice_type: dto.invoice_type,
      paid_status: dto.paid_status ?? null,
      created_at: createdAt,
      customer_id: dto.customer_id?.trim() || null,
      customer_name: dto.customer_name?.trim() || null,
      ...this.salesSnapshot(salesman, branch),
      ...totals,
      qr_code_data: this.buildQrPayload(createdAt, priced),
    };

    const detailRows = this.buildDetailRows(priced.pricedLines);

    // Cost price of invoice items from the product table.
    const costPriceTotal = priced.pricedLines.reduce(
      (sum, line) => sum + (line.product.cost_price ?? 0) * line.quantity,
      0,
    );

    // Load account links once, outside the write transaction.
    const accountLinks = await this.dataSource.manager
      .getRepository(AccountLink)
      .find({ where: { parent: 'Cash Sales' } });
    const linkByChild = new Map(accountLinks.map((link) => [link.child, link.account_code ?? '']));

    // Stock, header and lines commit together: a half-written sale cannot leak.
    return this.dataSource.transaction(async (manager) => {
      for (const [productId, quantity] of priced.stockNeeded) {
        await this.catalogService.decreaseStock(productId, quantity, manager);
      }
      const savedHeader = await manager.getRepository(InvoiceEntity).save(header);
      const rows = detailRows.map((row) => ({ ...row, invoice_id: savedHeader.id }));
      await manager.getRepository(InvoiceDetailEntity).insert(rows);

      // Trigger: write accounting transaction details from account_links.
      const transactionDate = createdAt.toISOString().slice(0, 10);
      const txRows = [
        {
          date: transactionDate,
          transaction_type: 'Cash Sales',
          transaction_sub_type: 'Cash-Debit',
          account_code: linkByChild.get('Cash-Debit') ?? '',
          debit: grandTotal,
          credit: 0,
          transaction_ref_no: invoiceNumber,
        },
        {
          date: transactionDate,
          transaction_type: 'Cash Sales',
          transaction_sub_type: 'Sales-Credit',
          account_code: linkByChild.get('Sales-Credit') ?? '',
          debit: 0,
          credit: subtotal,
          transaction_ref_no: invoiceNumber,
        },
        {
          date: transactionDate,
          transaction_type: 'Cash Sales',
          transaction_sub_type: 'COS-Debit',
          account_code: linkByChild.get('COS-Debit') ?? '',
          debit: costPriceTotal,
          credit: 0,
          transaction_ref_no: invoiceNumber,
        },
        {
          date: transactionDate,
          transaction_type: 'Cash Sales',
          transaction_sub_type: 'Stock-Credit',
          account_code: linkByChild.get('Stock-Credit') ?? '',
          debit: 0,
          credit: costPriceTotal,
          transaction_ref_no: invoiceNumber,
        },
        {
          date: transactionDate,
          transaction_type: 'Cash Sales',
          transaction_sub_type: 'VAT Payable',
          account_code: linkByChild.get('VAT Payable') ?? '',
          debit: 0,
          credit: taxAmount,
          transaction_ref_no: invoiceNumber,
        },
      ];
      await manager.getRepository(AccountTransactionDetail).insert(txRows);

      return this.toRecord(savedHeader, rows);
    });
  }

  /**
   * Re-prices a saved POS sale from the catalog. The invoice number and sale
   * time never change; only the cart, the salesman and the payment can.
   * Stock moves by the difference between the old and new quantities, so an
   * unchanged edit touches no stock at all.
   */
  async update(id: number, dto: UpdateInvoiceDto): Promise<Invoice> {
    const salesman = await this.salesmanService.findOneOrFail(dto.salesman_id);
    const branch = await this.branchService.findOneOrFail(salesman.branch_id);
    const priced = await this.priceInvoice(dto);
    const detailRows = this.buildDetailRows(priced.pricedLines);

    return this.dataSource.transaction(async (manager) => {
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

      const soldBefore = new Map<number, number>();
      const previous = await manager
        .getRepository(InvoiceDetailEntity)
        .find({ where: { invoice_id: id } });
      for (const line of previous) {
        soldBefore.set(line.product_id, (soldBefore.get(line.product_id) ?? 0) + line.quantity);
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

      Object.assign(header, this.salesSnapshot(salesman, branch), this.totalsSnapshot(priced), {
        paid_status: dto.paid_status ?? header.paid_status,
      });
      if (dto.customer_id !== undefined) {
        header.customer_id = dto.customer_id?.trim() || null;
      }
      if (dto.customer_name !== undefined) {
        header.customer_name = dto.customer_name?.trim() || null;
      }
      // The QR code stays signed against the original sale time and number.
      header.qr_code_data = this.buildQrPayload(header.created_at, priced);
      const savedHeader = await invoices.save(header);

      await manager.getRepository(InvoiceDetailEntity).delete({ invoice_id: id });
      const rows = detailRows.map((row) => ({ ...row, invoice_id: id }));
      await manager.getRepository(InvoiceDetailEntity).insert(rows);
      return this.toRecord(savedHeader, rows);
    });
  }

  /**
   * Prices a cart from the catalog and validates its payment before any write.
   * Checkout and invoice editing share this so totals cannot drift apart.
   */
  private async priceInvoice(dto: InvoiceInput): Promise<PricedInvoice> {
    const lines = await Promise.all(
      dto.items.map(async (item) => {
        const product = await this.catalogService.findByIdOrFail(item.product_id);
        const itemDiscountCents = toCents(item.discount_amount);
        const grossCents = Math.max(
          0,
          Math.round(product.price * item.quantity * 100) - itemDiscountCents,
        );
        return { product, quantity: item.quantity, itemDiscountCents, grossCents };
      }),
    );

    const stockNeeded = new Map<number, number>();
    for (const { product, quantity } of lines) {
      stockNeeded.set(product.id, (stockNeeded.get(product.id) ?? 0) + quantity);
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

  /** Snapshot columns that record who sold and from which branch. */
  private salesSnapshot(salesman: Salesman, branch: Branch) {
    return {
      cashier_id: salesman.id,
      // The legacy snapshot columns are 120 chars wide; branch/salesman names are 180.
      cashier_name_en: salesman.name.slice(0, 120),
      cashier_name_ar: salesman.name.slice(0, 120),
      branch_id: salesman.branch_id,
      branch_name_en: branch.name.slice(0, 120),
      branch_name_ar: branch.name.slice(0, 120),
      vat_number: BUSINESS.vatNumber,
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

  private buildQrPayload(createdAt: Date, priced: PricedInvoice): string {
    return buildZatcaQrPayload({
      sellerName: BUSINESS.sellerNameEn,
      vatNumber: BUSINESS.vatNumber,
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
      product_name_en: line.product.name_en,
      product_name_ar: line.product.name_ar,
      barcode: line.product.barcode,
      sku: line.product.sku,
      category_id: line.product.category_id,
      unit: line.product.unit,
      quantity: line.quantity,
      unit_price: line.product.price,
      vat_rate: line.product.vat_rate,
      discount_amount: fromCents(line.itemDiscountCents + line.orderShareCents),
      line_total: fromCents(line.taxableCents),
      net_amount: fromCents(line.netCents),
      tax_amount: fromCents(line.taxCents),
    }));
  }

  private async nextInvoiceNumber(date: Date): Promise<string> {
    const day = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('');
    const prefix = `INV-${day}-`;

    const last = await this.invoices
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

  /** Maps a header plus its stored lines back to the API invoice shape. */
  private toRecord(
    header: InvoiceEntity,
    lines: Array<Omit<InvoiceDetailEntity, 'id'>>,
  ): Invoice {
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
      return {
        id: line.product_id,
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
      invoice_number: header.invoice_number,
      invoice_type: header.invoice_type,
      paid_status: header.paid_status,
      created_at: header.created_at.toISOString(),
      customer_id: header.customer_id,
      customer_name:
        header.customer_name ?? (header.customer_id ? 'Customer' : WALK_IN_CUSTOMER),
      cashier_id: header.cashier_id,
      cashier_name_en: header.cashier_name_en,
      cashier_name_ar: header.cashier_name_ar,
      branch_name_en: header.branch_name_en,
      branch_name_ar: header.branch_name_ar,
      vat_number: header.vat_number,
      items,
      subtotal: header.subtotal,
      tax_amount: header.tax_amount,
      discount_amount: header.discount_amount,
      grand_total: header.grand_total,
      payment,
      qr_code_data: header.qr_code_data,
    };
  }
}
