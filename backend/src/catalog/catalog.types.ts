export type ProductUnit = 'piece' | 'kg' | 'pack' | 'box' | 'liter';

export interface Category {
  id: string;
  name_en: string;
  name_ar: string;
  icon?: string | null;
}

export interface Product {
  id: string;
  name_en: string;
  name_ar: string;
  barcode: string;
  sku: string;
  category_id: string;
  /** Selling price, VAT inclusive (SAR). */
  price: number;
  cost_price: number;
  vat_rate: number;
  unit: ProductUnit;
  stock_quantity: number;
  image?: string | null;
  color?: string | null;
}
