import type { Product } from './product'

export interface CartItem {
  id: string // Unique identifier in cart (product.id)
  product: Product
  quantity: number
  unit_price: number // VAT inclusive price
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
