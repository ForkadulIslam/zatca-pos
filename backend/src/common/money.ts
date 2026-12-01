/** Money is stored and calculated in halalas (cents) to avoid float drift. */
export const toCents = (amount: number): number => Math.round(amount * 100);

export const fromCents = (cents: number): number => Math.round(cents) / 100;

export interface VatSplit {
  /** Amount excluding VAT, in cents. */
  netCents: number;
  /** VAT portion, in cents. */
  taxCents: number;
}

/**
 * Splits a VAT-inclusive amount into its net and tax parts.
 * Retail prices in KSA are inclusive of VAT, so invoices are reverse-calculated.
 */
export function splitInclusiveVat(grossCents: number, vatRate: number): VatSplit {
  const netCents = Math.round(grossCents / (1 + vatRate));
  return { netCents, taxCents: grossCents - netCents };
}
