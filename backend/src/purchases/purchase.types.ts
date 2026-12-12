export type PurchasePaidStatus = 'Paid' | 'Due';

export type PurchasePaymentMethod = 'cash' | 'card' | 'bank';

/** One received line, priced in the unit that was bought (e.g. 5 CTN). */
export interface PurchaseLine {
  id: number;
  line_number: number;
  product_id: number;
  product_name_en: string;
  product_name_ar: string;
  barcode: string;
  sku: string;
  unit_id: number | null;
  unit: string;
  /** Base units per purchased unit (1 CTN = 20 PCS -> 20). */
  conversion_factor: number;
  quantity: number;
  /** `quantity * conversion_factor`, added to product stock. */
  base_quantity: number;
  /** Cost of one purchased unit, excluding VAT. */
  unit_cost: number;
  /** `unit_cost / conversion_factor`: cost of one base unit, excluding VAT. */
  base_unit_cost: number;
  vat_rate: number;
  /** Line discount, excluding VAT. */
  discount_amount: number;
  /** Line value after discount, excluding VAT. */
  net_amount: number;
  tax_amount: number;
  /** Net + VAT. */
  line_total: number;
}

export interface Purchase {
  id: number;
  purchase_number: string;
  supplier_id: number;
  supplier_code: string;
  supplier_name: string;
  supplier_vat_number: string;
  supplier_invoice_no: string | null;
  created_at: string;
  paid_status: PurchasePaidStatus;
  payment_method: PurchasePaymentMethod;
  notes: string | null;
  /** Totals excluding VAT. */
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  grand_total: number;
  items: PurchaseLine[];
}
