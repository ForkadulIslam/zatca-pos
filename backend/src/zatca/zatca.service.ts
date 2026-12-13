import { BadGatewayException, Injectable, Logger } from '@nestjs/common';

const DEFAULT_ZATCA_API_BASE = 'http://127.0.0.1:8000/api';
const REQUEST_TIMEOUT_MS = 15_000;

interface MatchBranchUpstream {
  success?: boolean;
  message?: string;
  id?: number;
  custom_id?: string;
  branch_name?: string;
  vat_number?: string;
  data?: {
    id?: number;
    custom_id?: string;
    branch_name?: string;
    vat_number?: string;
  };
}

interface IssueCreditNoteUpstream {
  success?: boolean;
  message?: string;
  credit_note_id?: number;
  credit_note_number?: string;
  credit_note_hash?: string;
  qr_code?: string;
  compliance?: { warning?: string };
}

interface IssueInvoiceUpstream {
  success?: boolean;
  message?: string;
  invoice_id?: number;
  invoice_number?: string;
  invoice_hash?: string;
  qr_code?: string;
  compliance?: { warning?: string };
}

export interface MatchBranchResult {
  success: true;
  message: string;
  id: number;
  custom_id: string | null;
  branch_name: string | null;
  vat_number: string | null;
}

export interface IssueInvoiceItem {
  name: string;
  quantity: number;
  /** Unit price excluding VAT, as the engine expects it. */
  price: number;
  vat_percent: number;
}

/** Answer of the engine for one invoice or one credit note. */
export interface IssueInvoiceResult {
  success: true;
  message: string;
  invoiceNumber: string;
  invoiceHash: string | null;
  qrCode: string | null;
  /** ZATCA compliance problem, for example a revoked certificate. */
  warning: string | null;
}

/**
 * Server-side client for the ZATCA engine. The browser never talks to the
 * engine directly, so the engine URL and its CORS/network surface stay private.
 */
@Injectable()
export class ZatcaService {
  private readonly logger = new Logger(ZatcaService.name);

  private apiBase(): string {
    return (process.env.ZATCA_API_BASE ?? DEFAULT_ZATCA_API_BASE).replace(/\/+$/, '');
  }

  /** Sends a JSON body to the engine and returns its JSON answer. */
  private async postToEngine<T>(path: string, body: unknown): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    let response: Response;
    try {
      response = await fetch(`${this.apiBase()}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.error(`ZATCA ${path} request failed: ${reason}`);
      throw new BadGatewayException('The ZATCA engine is not reachable');
    } finally {
      clearTimeout(timer);
    }

    const payload = (await response.json().catch(() => null)) as
      | (T & { message?: string })
      | null;

    if (!response.ok) {
      this.logger.error(`ZATCA ${path} returned HTTP ${response.status}`);
      throw new BadGatewayException(
        payload?.message ?? `The ZATCA engine returned HTTP ${response.status}`,
      );
    }

    if (!payload) {
      this.logger.error(`ZATCA ${path} returned no JSON body`);
      throw new BadGatewayException('The ZATCA engine returned an empty answer');
    }

    return payload;
  }

  /** `POST /zatca/match-branch` on the engine; returns the branch `unit_id` as `id`. */
  async matchBranch(branchProductKey: string): Promise<MatchBranchResult> {
    const payload = await this.postToEngine<MatchBranchUpstream>('/zatca/match-branch', {
      branch_product_key: branchProductKey,
    });

    const id = payload?.id ?? payload?.data?.id;
    if (typeof id !== 'number' || id <= 0) {
      this.logger.error('ZATCA match-branch returned no numeric unit id');
      throw new BadGatewayException(
        payload?.message ?? 'The ZATCA engine did not return a unit id',
      );
    }

    return {
      success: true,
      message: payload?.message ?? 'Branch product key matched successfully.',
      id,
      custom_id: payload?.custom_id ?? payload?.data?.custom_id ?? null,
      branch_name: payload?.branch_name ?? payload?.data?.branch_name ?? null,
      vat_number: payload?.vat_number ?? payload?.data?.vat_number ?? null,
    };
  }

  /**
   * `POST /zatca/issue-invoice` on the engine. The engine signs the simplified
   * invoice and reports it to ZATCA. We keep its answer on the local invoice.
   */
  async issueInvoice(input: {
    unitId: number;
    invoiceNumber: string;
    date: string;
    time: string;
    items: IssueInvoiceItem[];
  }): Promise<IssueInvoiceResult> {
    const payload = await this.postToEngine<IssueInvoiceUpstream>('/zatca/issue-invoice', {
      unit_id: input.unitId,
      invoice: {
        number: input.invoiceNumber,
        date: input.date,
        time: input.time,
      },
      items: input.items,
    });

    if (payload.success === false) {
      throw new BadGatewayException(payload.message ?? 'The ZATCA engine rejected the invoice');
    }

    const warning = payload.compliance?.warning?.trim() || null;

    return {
      success: true,
      message: payload.message ?? 'Invoice issued by the ZATCA engine',
      invoiceNumber: payload.invoice_number ?? input.invoiceNumber,
      invoiceHash: payload.invoice_hash ?? null,
      qrCode: payload.qr_code ?? null,
      warning,
    };
  }

  /**
   * `POST /zatca/issue-credit-note` on the engine. A return invoice goes to
   * ZATCA as a simplified credit note against the original sale.
   */
  async issueCreditNote(input: {
    unitId: number;
    creditNoteNumber: string;
    referenceInvoiceNumber: string;
    reason: string;
    paymentMethodCode: string;
    date: string;
    time: string;
    items: IssueInvoiceItem[];
  }): Promise<IssueInvoiceResult> {
    const payload = await this.postToEngine<IssueCreditNoteUpstream>(
      '/zatca/issue-credit-note',
      {
        unit_id: input.unitId,
        reference_invoice_number: input.referenceInvoiceNumber,
        reason: input.reason,
        payment_method_code: input.paymentMethodCode,
        credit_note: {
          number: input.creditNoteNumber,
          date: input.date,
          time: input.time,
        },
        items: input.items,
      },
    );

    if (payload.success === false) {
      throw new BadGatewayException(
        payload.message ?? 'The ZATCA engine rejected the credit note',
      );
    }

    const warning = payload.compliance?.warning?.trim() || null;

    return {
      success: true,
      message: payload.message ?? 'Credit note issued by the ZATCA engine',
      invoiceNumber: payload.credit_note_number ?? input.creditNoteNumber,
      invoiceHash: payload.credit_note_hash ?? null,
      qrCode: payload.qr_code ?? null,
      warning,
    };
  }
}
