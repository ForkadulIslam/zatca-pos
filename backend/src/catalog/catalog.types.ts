export type ProductUnit = string;

export interface Unit {
  id: number;
  code: string;
  name_en: string;
  name_ar: string;
  allow_fraction: boolean;
}

export interface ProductUnitRecord {
  id: number;
  product_id: number;
  unit_id: number;
  unit?: Unit;
  conversion_factor: number;
  barcode?: string | null;
  sale_price: number;
  cost_price: number;
  can_sell: boolean;
  can_purchase: boolean;
  is_default_sale: boolean;
  is_default_purchase: boolean;
}

export interface Category {
  id: number;
  name_en: string;
  name_ar: string;
  icon?: string | null;
}

export interface Product {
  id: number;
  name_en: string;
  name_ar: string;
  barcode: string;
  sku: string;
  category_id: number;
  base_unit_id?: number | null;
  base_unit?: Unit | null;
  /** Selling price, VAT inclusive (SAR) for 1 base unit. */
  price: number;
  cost_price: number;
  vat_rate: number;
  unit: ProductUnit;
  stock_quantity: number;
  image?: string | null;
  color?: string | null;
  units?: ProductUnitRecord[];
  /** Returned by barcode lookup when a specific packaging barcode matched. */
  matched_unit_id?: number | null;
}
