export interface Product {
  id: string
  name_en: string
  name_ar: string
  barcode: string
  sku: string
  category_id: string
  price: number // Selling price (VAT inclusive standard in Saudi retail)
  cost_price: number
  vat_rate: number // Standard 0.15 (15%) in KSA
  unit: 'piece' | 'kg' | 'pack' | 'box' | 'liter'
  stock_quantity: number
  image?: string
  color?: string
}

export interface Category {
  id: string
  name_en: string
  name_ar: string
  icon?: string
}
