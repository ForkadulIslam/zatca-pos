import type { Product } from '../catalog/catalog.types.js';

export type PaymentMethod = 'cash' | 'card' | 'split';

/** Where the sale was rung up: POS screen, ERP module, or an invoice return. */
export type InvoiceType = 'POS' | 'ERP' | 'INV-RET';

/** Payment status of an ERP invoice or return. */
export type PaidStatus = 'Paid' | 'Due';

/** Result of sending an invoice to the ZATCA engine. */
export type ZatcaVerificationStatus = 'VERIFIED' | 'FAILED';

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
  id: number;
  /** Original `invoice_details.id` when this line belongs to an `INV-RET` document. */
  original_detail_id?: number | null;
  unit_id?: number | null;
  unit_code?: string;
  conversion_factor?: number;
  base_quantity?: number;
  product: Product;
  quantity: number;
  /** Original sold quantity when returned. */
  sold_quantity?: number;
  /** Units returned on this line. */
  return_quantity?: number;
  /** Units still returnable on the original sale line. */
  remaining_quantity?: number;
  /** Unit price at the time of sale, VAT inclusive. */
  unit_price: number;
  /** Item discount plus its allocated share of the order discount. */
  discount_amount: number;
  net_amount: number;
  tax_amount: number;
  line_total: number;
}

export interface InvoiceCompanyDetails {
  name: string;
  vat_number: string;
  crn: string;
  phone: string | null;
  city: string;
  city_subdivision: string;
  street: string;
  building: string;
  postal: string;
  plot: string;
}

export interface InvoiceCustomerDetails {
  name: string;
  vat_number: string | null;
  crn: string | null;
  phone: string | null;
  email: string | null;
  street: string | null;
  building: string | null;
  city: string | null;
  city_subdivision: string | null;
  postal: string | null;
  plot: string | null;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  invoice_type: InvoiceType;
  created_at: string;
  paid_status?: PaidStatus | null;
  original_invoice_id?: number | null;
  invoice_reference?: string | null;
  return_reason?: string | null;
  /** NULL for the walk-in customer. */
  customer_id: string | null;
  customer_name: string;
  cashier_id: number;
  cashier_name_en: string;
  cashier_name_ar: string;
  /** Seller company name, resolved through the invoice branch. */
  company_name: string | null;
  /** Full seller company details for printed documents. */
  company_details?: InvoiceCompanyDetails | null;
  /** Full customer details when the invoice is linked to a customer. */
  customer_details?: InvoiceCustomerDetails | null;
  branch_name_en: string;
  branch_name_ar: string;
  /** Branch address/location text, resolved through the invoice branch. */
  branch_location: string | null;
  vat_number: string;
  items: InvoiceLine[];
  /** Totals excluding VAT. */
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  grand_total: number;
  payment: PaymentDetails;
  /** Base64 ZATCA Phase 1 TLV payload for the receipt QR code. */
  qr_code_data: string;
  /** True when at least one return invoice points to this sale. */
  has_returns?: boolean;
  /** NULL until this invoice is sent to the ZATCA engine. */
  zatca_status?: ZatcaVerificationStatus | null;
  zatca_verified_at?: string | null;
  zatca_invoice_hash?: string | null;
  /** Engine message or compliance warning for a failed verification. */
  zatca_message?: string | null;
}

/** A unit the customer can send goods back in (pieces, cartons, ...). */
export interface ReturnUnitOption {
  unit_id: number;
  code: string;
  name_en: string;
  name_ar: string;
  conversion_factor: number;
  allow_fraction: boolean;
  /** Price of one of these units, taken from the sold line price. */
  price: number;
}

/** Returnable summary line for an original sale (`GET /api/invoices/:id/returnable`). */
export interface ReturnableInvoiceLine {
  original_detail_id: number;
  line_number: number;
  unit_id?: number | null;
  unit_code?: string;
  conversion_factor?: number;
  base_quantity?: number;
  /** Exact base-unit numbers; use these for piece-level returns. */
  base_already_returned: number;
  base_remaining_quantity: number;
  /** Units the product can be returned in, smallest first. */
  return_units: ReturnUnitOption[];
  product: Product;
  sold_quantity: number;
  already_returned: number;
  remaining_quantity: number;
  unit_price: number;
  vat_rate: number;
  discount_amount: number;
  net_amount: number;
  tax_amount: number;
  line_total: number;
  already_refunded_gross: number;
}

export interface ReturnableInvoice {
  invoice: Invoice;
  lines: ReturnableInvoiceLine[];
}

/** One date row of the day-wise sales and returns report. */
export interface DayWiseReportRow {
  date: string;
  sales_before_tax: number;
  sales_tax: number;
  net_sales: number;
  returns_before_tax: number;
  returns_tax: number;
  net_returns: number;
  net_tax: number;
  final_net: number;
}

export interface DayWiseReportSummary {
  /** Sales before tax (VAT excluded). */
  net_sales: number;
  net_returns: number;
  net_tax: number;
  final_net: number;
}

export interface DayWiseReport {
  rows: DayWiseReportRow[];
  summary: DayWiseReportSummary;
}

/** One date row of the sales with VAT report. */
export interface SalesWithVatReportRow {
  date: string;
  /** Sales grand total (VAT included). */
  sales_value: number;
  /** VAT part of the sales value. */
  sales_vat: number;
  /** Return grand total (VAT included). */
  return_value: number;
  /** VAT part of the return value. */
  return_vat: number;
}

export interface SalesWithVatReportSummary {
  sales_value: number;
  sales_vat: number;
  return_value: number;
  return_vat: number;
}

export interface SalesWithVatReport {
  rows: SalesWithVatReportRow[];
  summary: SalesWithVatReportSummary;
}

/** One invoice shown in the day-wise report details list. */
export interface DayWiseReportInvoice {
  id: number;
  invoice_number: string;
  invoice_type: InvoiceType;
  created_at: string;
  customer_name: string;
  cashier_id: number;
  cashier_name_en: string;
  cashier_name_ar: string;
  branch_id: number | null;
  branch_name_en: string;
  branch_name_ar: string;
  invoice_reference: string | null;
  return_reason: string | null;
  subtotal: number;
  tax_amount: number;
  grand_total: number;
  paid_status: PaidStatus | null;
  payment_method: PaymentMethod;
}
