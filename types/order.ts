import type { Product } from './product'
import type { CartItem } from './cart'

export type PaymentMethod = 'cash' | 'card' | 'split'

/** Where a sale originated: the POS screen, ERP module, or an invoice return. */
export type InvoiceType = 'POS' | 'ERP' | 'INV-RET'

export type PaidStatus = 'Paid' | 'Due'

export interface CompanyDetails {
  name: string
  vat_number: string
  crn: string
  phone: string | null
  city: string
  city_subdivision: string
  street: string
  building: string
  postal: string
  plot: string
}

export interface CustomerDetails {
  name: string
  vat_number: string | null
  crn: string | null
  phone: string | null
  email: string | null
  street: string | null
  building: string | null
  city: string | null
  city_subdivision: string | null
  postal: string | null
  plot: string | null
}

export interface PaymentDetails {
  method: PaymentMethod
  cash_tendered?: number
  cash_change?: number
  card_amount?: number
  cash_amount?: number
  card_ref?: string
}

/** Receipt-shaped invoice used by the POS UI. */
export interface Invoice {
  id: number
  invoice_number: string
  invoice_type: InvoiceType
  created_at: string
  paid_status?: PaidStatus | null
  original_invoice_id?: number | null
  invoice_reference?: string | null
  return_reason?: string | null
  cashier_name: string
  cashier_id: number
  /** Seller company name from the company record. */
  company_name?: string | null
  /** Full seller company details for printed receipts. */
  company_details?: CompanyDetails | null
  /** Full customer details when the invoice is linked to a customer. */
  customer_details?: CustomerDetails | null
  branch_name_en: string
  branch_name_ar: string
  /** Branch address/location text from the branch record. */
  branch_location?: string | null
  vat_number: string // 15-digit KSA VAT number (e.g. 300000000000003)
  /** NULL for the anonymous walk-in customer. */
  customer_id?: string | null
  customer_name?: string
  items: CartItem[]
  subtotal: number // Excl. VAT
  tax_amount: number // 15% VAT
  discount_amount: number
  grand_total: number
  payment: PaymentDetails
  qr_code_data?: string
}

export interface ServerInvoiceLine {
  id: number
  original_detail_id?: number | null
  sold_quantity?: number
  return_quantity?: number
  product: Product
  quantity: number
  unit_id?: number | null
  unit_code?: string
  conversion_factor?: number
  base_quantity?: number
  unit_price: number
  discount_amount: number
  net_amount: number
  tax_amount: number
  line_total: number
}

/** Invoice exactly as the backend returns it from `/api/invoices`. */
export interface ServerInvoice {
  id: number
  invoice_number: string
  invoice_type: InvoiceType
  created_at: string
  paid_status?: PaidStatus | null
  original_invoice_id?: number | null
  invoice_reference?: string | null
  return_reason?: string | null
  customer_id: string | null
  customer_name: string
  company_details?: CompanyDetails | null
  customer_details?: CustomerDetails | null
  cashier_id: number
  cashier_name_en: string
  cashier_name_ar: string
  company_name: string | null
  branch_name_en: string
  branch_name_ar: string
  branch_location: string | null
  vat_number: string
  items: ServerInvoiceLine[]
  subtotal: number
  tax_amount: number
  discount_amount: number
  grand_total: number
  payment: PaymentDetails
  qr_code_data: string
  /** True when at least one return invoice points to this sale. */
  has_returns?: boolean
  /** NULL until this invoice is sent to the ZATCA engine. */
  zatca_status?: 'VERIFIED' | 'FAILED' | null
  zatca_verified_at?: string | null
  zatca_invoice_hash?: string | null
  /** Engine message or compliance warning for a failed verification. */
  zatca_message?: string | null
}

/** Quotation exactly as the backend returns it from `/api/quotations`. */
export interface ServerQuotation {
  id: number
  quotation_number: string
  created_at: string
  paid_status?: PaidStatus | null
  customer_id: string | null
  customer_name: string
  company_details?: CompanyDetails | null
  customer_details?: CustomerDetails | null
  cashier_id: number
  cashier_name_en: string
  cashier_name_ar: string
  company_name: string | null
  branch_name_en: string
  branch_name_ar: string
  branch_location: string | null
  vat_number: string
  items: ServerInvoiceLine[]
  subtotal: number
  tax_amount: number
  discount_amount: number
  grand_total: number
  payment: PaymentDetails
}

/** A unit the customer can send goods back in (pieces, cartons, ...). */
export interface ReturnUnitOption {
  unit_id: number
  code: string
  name_en: string
  name_ar: string
  conversion_factor: number
  allow_fraction: boolean
  /** Price of one of these units, taken from the sold line price. */
  price: number
}

export interface ReturnableInvoiceLine {
  original_detail_id: number
  line_number: number
  unit_id?: number | null
  unit_code?: string
  conversion_factor?: number
  base_quantity?: number
  /** Exact base-unit numbers; use these for piece-level returns. */
  base_already_returned: number
  base_remaining_quantity: number
  /** Units the product can be returned in, smallest first. */
  return_units: ReturnUnitOption[]
  product: Product
  sold_quantity: number
  already_returned: number
  remaining_quantity: number
  unit_price: number
  vat_rate: number
  discount_amount: number
  net_amount: number
  tax_amount: number
  line_total: number
  already_refunded_gross: number
}

export interface ReturnableInvoice {
  invoice: ServerInvoice
  lines: ReturnableInvoiceLine[]
}

export interface DayWiseReportRow {
  date: string
  sales_before_tax: number
  sales_tax: number
  net_sales: number
  returns_before_tax: number
  returns_tax: number
  net_returns: number
  net_tax: number
  final_net: number
}

export interface DayWiseReportSummary {
  /** Sales before tax (VAT excluded). */
  net_sales: number
  net_returns: number
  net_tax: number
  final_net: number
}

export interface SalesWithVatReportRow {
  date: string
  /** Sales grand total (VAT included). */
  sales_value: number
  /** VAT part of the sales value. */
  sales_vat: number
  /** Return grand total (VAT included). */
  return_value: number
  /** VAT part of the return value. */
  return_vat: number
}

export interface SalesWithVatReportSummary {
  sales_value: number
  sales_vat: number
  return_value: number
  return_vat: number
}

export interface SalesWithVatReport {
  rows: SalesWithVatReportRow[]
  summary: SalesWithVatReportSummary
}

export interface DayWiseReport {
  rows: DayWiseReportRow[]
  summary: DayWiseReportSummary
}

export interface DayWiseReportInvoice {
  id: number
  invoice_number: string
  invoice_type: InvoiceType
  created_at: string
  customer_name: string
  cashier_id: number
  cashier_name_en: string
  cashier_name_ar: string
  branch_id: number | null
  branch_name_en: string
  branch_name_ar: string
  invoice_reference: string | null
  return_reason: string | null
  subtotal: number
  tax_amount: number
  grand_total: number
  paid_status: PaidStatus | null
  payment_method: PaymentMethod
}
