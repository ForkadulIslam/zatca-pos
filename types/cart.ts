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
  subtotal: number // Total before VAT
  taxAmount: number // Total 15% VAT
  discountTotal: number // Total discounts
  grandTotal: number // Subtotal + Tax - Discount (final payable)
}
