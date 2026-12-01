export interface ZatcaQrInput {
  sellerName: string;
  vatNumber: string;
  /** ISO 8601 timestamp of invoice issuance. */
  timestamp: string;
  /** Invoice total including VAT. */
  total: number;
  /** Total VAT amount. */
  vatTotal: number;
}

const TAG_SELLER_NAME = 1;
const TAG_VAT_NUMBER = 2;
const TAG_TIMESTAMP = 3;
const TAG_INVOICE_TOTAL = 4;
const TAG_VAT_TOTAL = 5;

function encodeTlv(tag: number, value: string): Buffer {
  const bytes = Buffer.from(value, 'utf8');
  if (bytes.length > 255) {
    throw new RangeError(`ZATCA TLV value for tag ${tag} exceeds 255 bytes`);
  }
  return Buffer.concat([Buffer.from([tag, bytes.length]), bytes]);
}

/**
 * Builds the base64 TLV payload required by ZATCA Phase 1 (Generation)
 * for the simplified tax invoice QR code.
 */
export function buildZatcaQrPayload({
  sellerName,
  vatNumber,
  timestamp,
  total,
  vatTotal,
}: ZatcaQrInput): string {
  return Buffer.concat([
    encodeTlv(TAG_SELLER_NAME, sellerName),
    encodeTlv(TAG_VAT_NUMBER, vatNumber),
    encodeTlv(TAG_TIMESTAMP, timestamp),
    encodeTlv(TAG_INVOICE_TOTAL, total.toFixed(2)),
    encodeTlv(TAG_VAT_TOTAL, vatTotal.toFixed(2)),
  ]).toString('base64');
}
