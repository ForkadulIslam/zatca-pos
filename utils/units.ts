import type { Product, ProductUnitItem } from '~/types/product'

/**
 * A unit the POS can sell a product in. `conversion_factor` is how many base
 * units (stock units) one of these units contains, e.g. 1 CTN = 20 PCS.
 */
export interface SaleUnit {
  unit_id: number | null
  unit_code: string
  label_en: string
  label_ar: string
  conversion_factor: number
  sale_price: number
  allow_fraction: boolean
  barcode?: string | null
  is_default: boolean
}

function fromProductUnit(row: ProductUnitItem): SaleUnit {
  return {
    unit_id: row.unit_id,
    unit_code: row.unit?.code ?? String(row.unit_id),
    label_en: row.unit?.name_en ?? row.unit?.code ?? `Unit ${row.unit_id}`,
    label_ar: row.unit?.name_ar ?? row.unit?.code ?? `وحدة ${row.unit_id}`,
    conversion_factor: row.conversion_factor > 0 ? row.conversion_factor : 1,
    sale_price: row.sale_price,
    allow_fraction: row.unit?.allow_fraction ?? false,
    barcode: row.barcode ?? null,
    is_default: row.is_default_sale
  }
}

/** Base-unit fallback for products saved before the unit matrix existed. */
function legacyUnit(product: Product): SaleUnit {
  return {
    unit_id: product.base_unit_id ?? null,
    unit_code: product.base_unit?.code ?? product.unit,
    label_en: product.base_unit?.name_en ?? product.unit,
    label_ar: product.base_unit?.name_ar ?? product.unit,
    conversion_factor: 1,
    sale_price: product.price,
    allow_fraction: product.base_unit?.allow_fraction ?? false,
    barcode: product.barcode,
    is_default: true
  }
}

/** Every sellable unit of a product, smallest unit first. */
export function saleUnits(product: Product): SaleUnit[] {
  const rows = (product.units ?? []).filter(u => u.can_sell)
  if (rows.length === 0) return [legacyUnit(product)]
  return rows
    .map(fromProductUnit)
    .sort((a, b) => a.conversion_factor - b.conversion_factor)
}

/** The unit a plain product-card tap should use (pieces, not the carton). */
export function defaultSaleUnit(product: Product): SaleUnit {
  const options = saleUnits(product)
  return (
    options.find(u => u.is_default && u.unit_id === product.base_unit_id) ??
    options.find(u => u.unit_id === product.base_unit_id) ??
    options.find(u => u.is_default) ??
    options.find(u => u.conversion_factor === 1) ??
    options[0]
  )
}

/** Finds a sellable unit by id; falls back to the default sale unit. */
export function findSaleUnit(product: Product, unitId: number | null | undefined): SaleUnit {
  if (unitId === null || unitId === undefined) return defaultSaleUnit(product)
  return saleUnits(product).find(u => u.unit_id === unitId) ?? defaultSaleUnit(product)
}

/** Stable cart line key: the same product in two units is two lines. */
export function cartLineKey(productId: number, unitId: number | null | undefined): string {
  return `${productId}:${unitId ?? 'base'}`
}

/** 1 -> "1", 1.5 -> "1.5", 20.000 -> "20". */
export function formatQuantity(value: number): string {
  if (!Number.isFinite(value)) return '0'
  return String(Math.round(value * 1000) / 1000)
}

/** How many whole (or fractional) units fit in a base-unit quantity. */
export function unitsFromBase(baseQuantity: number, unit: SaleUnit): number {
  const factor = unit.conversion_factor > 0 ? unit.conversion_factor : 1
  const raw = Math.max(0, baseQuantity) / factor
  return unit.allow_fraction ? Math.floor(raw * 1000) / 1000 : Math.floor(raw)
}

/**
 * A unit a product can be bought in. `cost_price` is the price of one of
 * these units, excluding VAT, as last paid or entered in the catalog.
 */
export interface PurchaseUnit {
  unit_id: number | null
  unit_code: string
  label_en: string
  label_ar: string
  conversion_factor: number
  cost_price: number
  allow_fraction: boolean
  is_default: boolean
}

function purchaseUnitFromRow(row: ProductUnitItem): PurchaseUnit {
  return {
    unit_id: row.unit_id,
    unit_code: row.unit?.code ?? String(row.unit_id),
    label_en: row.unit?.name_en ?? row.unit?.code ?? `Unit ${row.unit_id}`,
    label_ar: row.unit?.name_ar ?? row.unit?.code ?? `وحدة ${row.unit_id}`,
    conversion_factor: row.conversion_factor > 0 ? row.conversion_factor : 1,
    cost_price: row.cost_price,
    allow_fraction: row.unit?.allow_fraction ?? false,
    is_default: row.is_default_purchase
  }
}

function legacyPurchaseUnit(product: Product): PurchaseUnit {
  return {
    unit_id: product.base_unit_id ?? null,
    unit_code: product.base_unit?.code ?? product.unit,
    label_en: product.base_unit?.name_en ?? product.unit,
    label_ar: product.base_unit?.name_ar ?? product.unit,
    conversion_factor: 1,
    cost_price: product.cost_price,
    allow_fraction: product.base_unit?.allow_fraction ?? false,
    is_default: true
  }
}

/** Every unit the product can be bought in, smallest first. */
export function purchaseUnits(product: Product): PurchaseUnit[] {
  const rows = (product.units ?? []).filter(u => u.can_purchase)
  if (rows.length === 0) return [legacyPurchaseUnit(product)]
  return rows
    .map(purchaseUnitFromRow)
    .sort((a, b) => a.conversion_factor - b.conversion_factor)
}

/** The unit a purchase line starts with (the marked purchase unit). */
export function defaultPurchaseUnit(product: Product): PurchaseUnit {
  const options = purchaseUnits(product)
  return (
    options.find(u => u.is_default) ??
    options.find(u => u.conversion_factor === 1) ??
    options[0]
  )
}

/** Finds a purchase unit by id; falls back to the default purchase unit. */
export function findPurchaseUnit(product: Product, unitId: number | null | undefined): PurchaseUnit {
  if (unitId === null || unitId === undefined) return defaultPurchaseUnit(product)
  return purchaseUnits(product).find(u => u.unit_id === unitId) ?? defaultPurchaseUnit(product)
}

/** "1 CTN = 20 PCS" style helper for the UI. */
export function conversionHint(unit: SaleUnit, baseCode: string): string {
  if (unit.conversion_factor === 1) return `1 ${unit.unit_code} = 1 ${baseCode}`
  return `1 ${unit.unit_code} = ${formatQuantity(unit.conversion_factor)} ${baseCode}`
}
