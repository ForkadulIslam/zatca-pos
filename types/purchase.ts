/** API contract for the purchase module (NestJS backend). */

export type PurchasePaidStatus = 'Paid' | 'Due'

export type PurchasePaymentMethod = 'cash' | 'card' | 'bank'

export interface PurchaseLine {
  id: number
  line_number: number
  product_id: number
  product_name_en: string
  product_name_ar: string
  barcode: string
  sku: string
  unit_id: number | null
  unit: string
  /** Base units per purchased unit (1 CTN = 20 PCS -> 20). */
  conversion_factor: number
  quantity: number
  /** `quantity * conversion_factor`, added to stock. */
  base_quantity: number
  /** Cost of one purchased unit, excluding VAT. */
  unit_cost: number
  /** `unit_cost / conversion_factor`, excluding VAT. */
  base_unit_cost: number
  vat_rate: number
  discount_amount: number
  net_amount: number
  tax_amount: number
  line_total: number
}

export interface Purchase {
  id: number
  purchase_number: string
  supplier_id: number
  branch_id: number | null
  salesman_id: number | null
  supplier_code: string
  supplier_name: string
  supplier_vat_number: string
  supplier_invoice_no: string | null
  created_at: string
  paid_status: PurchasePaidStatus
  payment_method: PurchasePaymentMethod
  notes: string | null
  subtotal: number
  tax_amount: number
  discount_amount: number
  grand_total: number
  items: PurchaseLine[]
  /** True when at least one purchase return points to this purchase. */
  has_returns: boolean
  /** NULL until this purchase is sent to the ZATCA engine. */
  zatca_status: 'VERIFIED' | 'FAILED' | null
  zatca_verified_at: string | null
  zatca_invoice_hash: string | null
  zatca_message: string | null
}

export interface PurchaseReturnLine {
  id: number
  line_number: number
  original_detail_id: number
  product_id: number
  product_name_en: string
  product_name_ar: string
  barcode: string
  sku: string
  unit_id: number | null
  unit: string
  conversion_factor: number
  quantity: number
  base_quantity: number
  unit_cost: number
  vat_rate: number
  discount_amount: number
  net_amount: number
  tax_amount: number
  line_total: number
  return_quantity: number
  base_return_quantity: number
}

export interface PurchaseReturn {
  id: number
  return_number: string
  purchase_id: number
  purchase_number: string
  supplier_id: number
  supplier_code: string
  supplier_name: string
  supplier_vat_number: string
  created_at: string
  return_reason: string | null
  subtotal: number
  tax_amount: number
  discount_amount: number
  grand_total: number
  items: PurchaseReturnLine[]
  /** ZATCA credit note status for this purchase return. */
  zatca_status: 'VERIFIED' | 'FAILED' | null
  zatca_verified_at: string | null
  zatca_invoice_hash: string | null
  zatca_message: string | null
}

/** One line of a purchase that can still be returned (`GET /purchases/:id/returnable`). */
export interface ReturnablePurchaseLine {
  original_detail_id: number
  line_number: number
  product_id: number
  product_name_en: string
  product_name_ar: string
  barcode: string
  sku: string
  unit_id: number | null
  unit: string
  conversion_factor: number
  allow_fraction: boolean
  purchased_quantity: number
  already_returned: number
  remaining_quantity: number
  base_remaining_quantity: number
  unit_cost: number
  vat_rate: number
  discount_amount: number
  net_amount: number
  tax_amount: number
  line_total: number
  already_refunded_net: number
  already_refunded_tax: number
  already_refunded_gross: number
}

export interface ReturnablePurchase {
  purchase: Purchase
  lines: ReturnablePurchaseLine[]
  has_returns: boolean
}

export interface PurchaseReturnItemInput {
  original_detail_id: number
  return_quantity: number
}

export interface CreatePurchaseReturnInput {
  original_purchase_id: number
  return_reason?: string
  items: PurchaseReturnItemInput[]
}

export interface PurchaseItemInput {
  product_id: number
  unit_id?: number | null
  quantity: number
  /** Cost of one unit, excluding VAT. */
  unit_cost: number
  discount_amount: number
}

export interface CreatePurchaseInput {
  supplier_id: number
  salesman_id?: number | null
  supplier_invoice_no?: string | null
  paid_status: PurchasePaidStatus
  payment_method: PurchasePaymentMethod
  notes?: string | null
  items: PurchaseItemInput[]
}
