import type { Product } from '../catalog/catalog.types.js';

export type PaymentMethod = 'cash' | 'card' | 'split';

export interface PaymentDetails {
  method: PaymentMethod;
  cash_tendered?: number;
  cash_change?: number;
  cash_amount?: number;
  card_amount?: number;
  card_ref?: string;
}

export interface InvoiceLine {
  /** Product identifier, matching the catalog. */
  id: string;
  product: Product;
  quantity: number;
  /** Unit price at the time of sale, VAT inclusive. */
  unit_price: number;
  /** Item discount plus its allocated share of the order discount. */
  discount_amount: number;
  net_amount: number;
  tax_amount: number;
  line_total: number;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  created_at: string;
  cashier_id: string;
  cashier_name_en: string;
  cashier_name_ar: string;
  branch_name_en: string;
  branch_name_ar: string;
  vat_number: string;
  customer_name?: string;
  items: InvoiceLine[];
  /** Totals excluding VAT. */
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  grand_total: number;
  payment: PaymentDetails;
  /** Base64 ZATCA Phase 1 TLV payload for the receipt QR code. */
  qr_code_data: string;
}
