import { BadGatewayException, Injectable, Logger } from '@nestjs/common';

const DEFAULT_ZATCA_API_BASE = 'http://127.0.0.1:8000/api';
const REQUEST_TIMEOUT_MS = 10_000;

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

export interface MatchBranchResult {
  success: true;
  message: string;
  id: number;
  custom_id: string | null;
  branch_name: string | null;
  vat_number: string | null;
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

  /** `POST /zatca/match-branch` on the engine; returns the branch `unit_id` as `id`. */
  async matchBranch(branchProductKey: string): Promise<MatchBranchResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    let response: Response;
    try {
      response = await fetch(`${this.apiBase()}/zatca/match-branch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ branch_product_key: branchProductKey }),
        signal: controller.signal,
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.error(`ZATCA match-branch request failed: ${reason}`);
      throw new BadGatewayException('The ZATCA engine is not reachable');
    } finally {
      clearTimeout(timer);
    }

    const payload = (await response.json().catch(() => null)) as MatchBranchUpstream | null;

    if (!response.ok) {
      this.logger.error(`ZATCA match-branch returned HTTP ${response.status}`);
      throw new BadGatewayException(
        payload?.message ?? `The ZATCA engine returned HTTP ${response.status}`,
      );
    }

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
}
