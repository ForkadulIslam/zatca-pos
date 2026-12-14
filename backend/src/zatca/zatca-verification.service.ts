import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InvoiceDetailEntity } from '../invoices/invoice-detail.entity.js';
import { InvoiceReturnDetailEntity } from '../invoices/invoice-return-detail.entity.js';
import { InvoiceEntity } from '../invoices/invoice.entity.js';
import type { ZatcaVerificationStatus } from '../invoices/invoice.types.js';
import { BranchService } from '../branch/branch.service.js';
import {
  ZatcaService,
  type IssueInvoiceItem,
  type IssueInvoiceResult,
} from './zatca.service.js';

export interface ZatcaVerificationResult {
  invoice_id: number;
  status: ZatcaVerificationStatus;
  verified_at: string | null;
  invoice_hash: string | null;
  qr_code: string | null;
  message: string | null;
}

/** Local date and time parts, in the format the engine expects. */
function dateAndTime(value: Date): { date: string; time: string } {
  const pad = (part: number) => String(part).padStart(2, '0');
  return {
    date: `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`,
    time: `${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}`,
  };
}

/** Rounds to 2 decimals, so money never carries float noise. */
const money = (value: number): number => Math.round(value * 100) / 100;

/**
 * Sends one stored invoice to the ZATCA engine as a simplified tax invoice and
 * keeps the answer on the invoice row, so the lists can show a verified label.
 */
@Injectable()
export class ZatcaVerificationService {
  private readonly logger = new Logger(ZatcaVerificationService.name);

  constructor(
    @InjectRepository(InvoiceEntity)
    private readonly invoices: Repository<InvoiceEntity>,
    @InjectRepository(InvoiceDetailEntity)
    private readonly details: Repository<InvoiceDetailEntity>,
    @InjectRepository(InvoiceReturnDetailEntity)
    private readonly returnDetails: Repository<InvoiceReturnDetailEntity>,
    private readonly zatcaService: ZatcaService,
    private readonly branchService: BranchService,
  ) {}

  async verify(invoiceId: number): Promise<ZatcaVerificationResult> {
    const invoice = await this.invoices.findOneBy({ id: invoiceId });
    if (!invoice) {
      throw new NotFoundException(`Invoice ${invoiceId} was not found`);
    }
    // A return invoice goes to the engine as a simplified credit note.
    const isReturn = invoice.invoice_type === 'INV-RET';

    // The device belongs to the invoice branch, so read its unit id from there.
    if (!invoice.branch_id) {
      throw new BadRequestException('This invoice has no branch');
    }
    const branch = await this.branchService.findOneOrFail(invoice.branch_id);
    const unitId = branch.zatca_unit_id;
    if (!unitId) {
      throw new BadRequestException(
        `Link the ZATCA device for branch ${branch.name} first`,
      );
    }

    // A verified invoice is never sent twice. A failed one can be sent again
    // from the list, for example after the branch certificate is fixed.
    if (invoice.zatca_status === 'VERIFIED') {
      return this.toResult(invoice);
    }

    let items: IssueInvoiceItem[];
    if (isReturn) {
      // Returns keep their lines in their own table, and only the returned
      // quantity goes to the credit note.
      const rows = await this.returnDetails.find({
        where: { invoice_id: invoiceId },
        order: { line_number: 'ASC' },
      });
      if (rows.length === 0) {
        throw new BadRequestException('This return has no items to send');
      }
      items = rows.map((row) => {
        const quantity = row.return_quantity > 0 ? row.return_quantity : 1;
        return {
          name: row.product_name_en,
          quantity,
          price: money(row.net_amount / quantity),
          vat_percent: row.vat_rate,
        };
      });
    } else {
      const rows = await this.details.find({
        where: { invoice_id: invoiceId },
        order: { line_number: 'ASC' },
      });
      if (rows.length === 0) {
        throw new BadRequestException('This invoice has no items to send');
      }
      items = rows.map((row) => {
        const quantity = row.quantity > 0 ? row.quantity : 1;
        return {
          name: row.product_name_en,
          quantity,
          // The engine takes the unit price before VAT.
          price: money(row.net_amount / quantity),
          vat_percent: row.vat_rate,
        };
      });
    }

    const { date, time } = dateAndTime(invoice.created_at);
    let answer: IssueInvoiceResult;
    try {
      answer = isReturn
        ? await this.zatcaService.issueCreditNote({
            unitId,
            creditNoteNumber: invoice.invoice_number,
            referenceInvoiceNumber: await this.referenceNumber(invoice),
            reason: invoice.return_reason?.trim() || 'Customer return',
            // ZATCA payment means: 10 = cash, 30 = credit (card).
            paymentMethodCode: invoice.payment_method === 'cash' ? '10' : '30',
            date,
            time,
            items,
          })
        : await this.zatcaService.issueInvoice({
            unitId,
            invoiceNumber: invoice.invoice_number,
            date,
            time,
            items,
          });
    } catch (error) {
      // A failed invoice was already signed once, so a new attempt meets its own
      // invoice number. Keep the row failed and say why, instead of an error page.
      const message = error instanceof Error ? error.message : String(error);
      if (invoice.zatca_status === 'FAILED' && /already been taken/i.test(message)) {
        invoice.zatca_message = message.slice(0, 500);
        await this.invoices.save(invoice);
        return this.toResult(invoice);
      }
      throw error;
    }

    /**
     * A pass is the signed invoice hash and the QR code in the answer. The
     * engine also reports warnings for demo or revoked units, so a warning
     * alone does not mean the invoice failed. Keep the text for the badge.
     */
    const passed = Boolean(answer.invoiceHash && answer.qrCode);
    const status: ZatcaVerificationStatus = passed ? 'VERIFIED' : 'FAILED';
    const message = (answer.warning ?? answer.message ?? '').slice(0, 500);

    if (status === 'FAILED') {
      this.logger.warn(`Invoice ${invoice.invoice_number} has no invoice hash or QR code`);
    }

    invoice.zatca_status = status;
    invoice.zatca_unit_id = unitId;
    invoice.zatca_verified_at = new Date();
    invoice.zatca_invoice_hash = answer.invoiceHash;
    invoice.zatca_qr_code = answer.qrCode;
    invoice.zatca_message = message;
    await this.invoices.save(invoice);

    return this.toResult(invoice);
  }

  /** The sale number that a credit note must point at. */
  private async referenceNumber(invoice: InvoiceEntity): Promise<string> {
    if (invoice.invoice_reference) return invoice.invoice_reference;
    if (invoice.original_invoice_id) {
      const original = await this.invoices.findOneBy({ id: invoice.original_invoice_id });
      if (original) return original.invoice_number;
    }
    throw new BadRequestException('This return invoice has no original invoice number');
  }

  private toResult(invoice: InvoiceEntity): ZatcaVerificationResult {
    return {
      invoice_id: invoice.id,
      status: invoice.zatca_status ?? 'FAILED',
      verified_at: invoice.zatca_verified_at ? invoice.zatca_verified_at.toISOString() : null,
      invoice_hash: invoice.zatca_invoice_hash,
      qr_code: invoice.zatca_qr_code,
      message: invoice.zatca_message,
    };
  }
}
