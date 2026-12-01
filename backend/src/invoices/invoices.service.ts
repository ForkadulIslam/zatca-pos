import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AuthService } from '../auth/auth.service.js';
import { CatalogService } from '../catalog/catalog.service.js';
import { BUSINESS } from '../common/business.js';
import { fromCents, splitInclusiveVat, toCents } from '../common/money.js';
import type { CreateInvoiceDto } from './dto/create-invoice.dto.js';
import type { Invoice, InvoiceLine, PaymentDetails } from './invoice.types.js';
import { buildZatcaQrPayload } from './zatca-qr.js';

@Injectable()
export class InvoicesService {
  private readonly invoices: Invoice[] = [];
  private readonly dailySequence = new Map<string, number>();

  constructor(
    private readonly catalogService: CatalogService,
    private readonly authService: AuthService,
  ) {}

  findAll(): Invoice[] {
    return [...this.invoices].reverse();
  }

  findOne(id: string): Invoice {
    const invoice = this.invoices.find((candidate) => candidate.id === id);
    if (!invoice) {
      throw new NotFoundException(`Invoice ${id} was not found`);
    }
    return invoice;
  }

  async create(dto: CreateInvoiceDto): Promise<Invoice> {
    const cashier = this.authService.findByIdOrFail(dto.cashier_id);

    // Prices always come from the catalog, never from the client.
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

    const stockNeeded = new Map<string, number>();
    for (const { product, quantity } of lines) {
      stockNeeded.set(product.id, (stockNeeded.get(product.id) ?? 0) + quantity);
    }
    for (const [productId, quantity] of stockNeeded) {
      await this.catalogService.assertStockAvailable(productId, quantity);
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
    const payment = this.buildPayment(dto.payment, grandCents);

    for (const [productId, quantity] of stockNeeded) {
      await this.catalogService.decreaseStock(productId, quantity);
    }

    const createdAt = new Date();
    const invoice: Invoice = {
      id: `inv-${randomUUID()}`,
      invoice_number: this.nextInvoiceNumber(createdAt),
      created_at: createdAt.toISOString(),
      cashier_id: cashier.id,
      cashier_name_en: cashier.name_en,
      cashier_name_ar: cashier.name_ar,
      branch_name_en: cashier.branch_name_en,
      branch_name_ar: cashier.branch_name_ar,
      vat_number: BUSINESS.vatNumber,
      customer_name: dto.customer_name,
      items: pricedLines.map(
        (line): InvoiceLine => ({
          id: line.product.id,
          product: line.product,
          quantity: line.quantity,
          unit_price: line.product.price,
          discount_amount: fromCents(line.itemDiscountCents + line.orderShareCents),
          net_amount: fromCents(line.netCents),
          tax_amount: fromCents(line.taxCents),
          line_total: fromCents(line.taxableCents),
        }),
      ),
      subtotal: fromCents(subtotalCents),
      tax_amount: fromCents(taxCents),
      discount_amount: fromCents(discountCents),
      grand_total: fromCents(grandCents),
      payment,
      qr_code_data: buildZatcaQrPayload({
        sellerName: BUSINESS.sellerNameEn,
        vatNumber: BUSINESS.vatNumber,
        timestamp: createdAt.toISOString(),
        total: fromCents(grandCents),
        vatTotal: fromCents(taxCents),
      }),
    };

    this.invoices.push(invoice);
    return invoice;
  }

  private nextInvoiceNumber(date: Date): string {
    const day = date.toISOString().slice(0, 10).replaceAll('-', '');
    const next = (this.dailySequence.get(day) ?? 0) + 1;
    this.dailySequence.set(day, next);
    return `INV-${day}-${String(next).padStart(4, '0')}`;
  }

  private buildPayment(
    payment: CreateInvoiceDto['payment'],
    grandCents: number,
  ): PaymentDetails {
    if (payment.method === 'cash') {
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
}
