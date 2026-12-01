/**
 * Money helpers shared by the POS screens. Values are kept in halalas (cents)
 * so totals never drift the way repeated float arithmetic does. This mirrors
 * `backend/src/common/money.ts` so the register shows exactly what the invoice
 * API will compute for the same cart.
 */
export const toCents = (amount: number): number => Math.round(amount * 100)

export const fromCents = (cents: number): number => Math.round(cents) / 100

export interface VatSplit {
  /** Amount excluding VAT, in cents. */
  netCents: number
  /** VAT portion, in cents. */
  taxCents: number
}

/** Splits a VAT-inclusive amount into its net and tax parts. */
export function splitInclusiveVat(grossCents: number, vatRate: number): VatSplit {
  const netCents = Math.round(grossCents / (1 + vatRate))
  return { netCents, taxCents: grossCents - netCents }
}

/** The subset of a cart line the totals need. All amounts are VAT inclusive. */
export interface CartLineInput {
  unit_price: number
  quantity: number
  discount_amount: number
  vat_rate: number
}

export interface CartTotalsCents {
  itemCount: number
  /** Gross (VAT inclusive) after item discounts, before the order discount. */
  grossCents: number
  subtotalCents: number
  taxCents: number
  discountCents: number
  grandCents: number
  /** Distinct VAT rates present in the cart, e.g. [0, 0.15]. */
  vatRates: number[]
}

/**
 * Prices are VAT inclusive, so each line is reverse-calculated at its own rate
 * after both discounts. An order discount is spread across the lines in
 * proportion to their gross value (the last line absorbs the rounding) so tax
 * stays correct for mixed-rate baskets.
 */
export function calculateCartTotals(
  lines: CartLineInput[],
  orderDiscount: number,
): CartTotalsCents {
  const priced = lines.map((line) => {
    const lineCents = Math.round(line.unit_price * line.quantity * 100)
    const itemDiscountCents = Math.min(Math.max(0, toCents(line.discount_amount)), Math.max(0, lineCents))
    return {
      grossCents: Math.max(0, lineCents - itemDiscountCents),
      itemDiscountCents,
      vatRate: line.vat_rate,
    }
  })

  const grossCents = priced.reduce((sum, line) => sum + line.grossCents, 0)
  const orderDiscountCents = Math.min(Math.max(0, toCents(orderDiscount)), grossCents)

  let allocatedCents = 0
  const taxed = priced.map((line, index) => {
    const isLastLine = index === priced.length - 1
    const orderShareCents =
      orderDiscountCents === 0
        ? 0
        : isLastLine
          ? orderDiscountCents - allocatedCents
          : Math.round((orderDiscountCents * line.grossCents) / grossCents)
    allocatedCents += orderShareCents

    return {
      ...line,
      orderShareCents,
      ...splitInclusiveVat(line.grossCents - orderShareCents, line.vatRate),
    }
  })

  const subtotalCents = taxed.reduce((sum, line) => sum + line.netCents, 0)
  const taxCents = taxed.reduce((sum, line) => sum + line.taxCents, 0)

  return {
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
    grossCents,
    subtotalCents,
    taxCents,
    discountCents: taxed.reduce((sum, line) => sum + line.itemDiscountCents + line.orderShareCents, 0),
    grandCents: subtotalCents + taxCents,
    vatRates: [...new Set(priced.filter((line) => line.grossCents > 0).map((line) => line.vatRate))].sort(
      (a, b) => a - b,
    ),
  }
}

/** `0.15` -> `"15%"`, used for the VAT labels on the register and receipts. */
export function formatVatRates(rates: number[]): string {
  return rates.map((rate) => `${Number((rate * 100).toFixed(2))}%`).join(' / ')
}
