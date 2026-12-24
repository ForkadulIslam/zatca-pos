import type {
  InvoiceCompanyDetails,
  InvoiceCustomerDetails,
  InvoiceLine,
  PaidStatus,
  PaymentDetails,
} from '../invoices/invoice.types.js';

/** Quotation as the API returns it. Same shape as an invoice, minus ZATCA and returns. */
export interface Quotation {
  id: number;
  quotation_number: string;
  created_at: string;
  paid_status: PaidStatus | null;
  /** NULL for the walk-in customer. */
  customer_id: string | null;
  customer_name: string;
  cashier_id: number;
  cashier_name_en: string;
  cashier_name_ar: string;
  /** Seller company name, resolved through the quotation branch. */
  company_name: string | null;
  /** Full seller company details for printed documents. */
  company_details?: InvoiceCompanyDetails | null;
  /** Full customer details when the quotation is linked to a customer. */
  customer_details?: InvoiceCustomerDetails | null;
  branch_name_en: string;
  branch_name_ar: string;
  /** Branch address/location text, resolved through the quotation branch. */
  branch_location: string | null;
  vat_number: string;
  items: InvoiceLine[];
  /** Totals excluding VAT. */
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  grand_total: number;
  payment: PaymentDetails;
}
