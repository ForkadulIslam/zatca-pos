import type { CartItem } from './cart'

export type PaymentMethod = 'cash' | 'card' | 'split'

export interface PaymentDetails {
  method: PaymentMethod
  cash_tendered?: number
  cash_change?: number
  card_amount?: number
  cash_amount?: number
  card_ref?: string
}

export interface Invoice {
  id: string
  invoice_number: string
  created_at: string
  cashier_name: string
  cashier_id: string
  branch_name_en: string
  branch_name_ar: string
  vat_number: string // 15-digit KSA VAT number (e.g. 300000000000003)
  customer_name?: string
  items: CartItem[]
  subtotal: number // Excl. VAT
  tax_amount: number // 15% VAT
  discount_amount: number
  grand_total: number
  payment: PaymentDetails
  qr_code_data?: string
}
