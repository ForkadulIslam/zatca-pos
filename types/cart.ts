import type { Product } from './product'

export interface CartItem {
  id: string // Unique cart line key: `${product.id}:${unit_id ?? 'base'}`
  product: Product
  unit_id: number | null // Sold unit; null only for legacy products without units
  unit_code: string // e.g. "CTN"
  conversion_factor: number // Base units per sold unit (1 CTN = 20 PCS -> 20)
  allow_fraction: boolean // False for pieces/cartons, true for KG/metres
  quantity: number // In the sold unit above
  unit_price: number // VAT inclusive price for one sold unit
  discount_amount: number // in SAR
  notes?: string
}

export interface CartSummary {
  itemCount: number
  grossTotal: number // VAT inclusive total after item discounts, before the order discount
  subtotal: number // Total before VAT
  taxAmount: number // VAT portion, calculated per product VAT rate
  discountTotal: number // Total discounts
  grandTotal: number // Subtotal + Tax (final payable)
  vatRates: number[] // Distinct VAT rates in the cart, e.g. [0, 0.15]
}
