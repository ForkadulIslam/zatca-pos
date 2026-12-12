import { z } from 'zod';
import { idSchema } from '../../common/validation.js';

export const productUnitInputSchema = z.object({
  unit_id: idSchema,
  conversion_factor: z.number().positive().max(100_000),
  barcode: z.string().trim().max(64).nullish(),
  sale_price: z.number().min(0).max(9_999_999),
  cost_price: z.number().min(0).max(9_999_999),
  can_sell: z.boolean().default(true),
  can_purchase: z.boolean().default(true),
  is_default_sale: z.boolean().default(false),
  is_default_purchase: z.boolean().default(false),
});

const productFields = z.object({
  name_en: z.string().trim().min(1).max(180),
  name_ar: z.string().trim().min(1).max(180),
  barcode: z.string().trim().min(1).max(64),
  sku: z.string().trim().min(1).max(64),
  category_id: idSchema,
  base_unit_id: idSchema.optional(),
  /** Selling price, VAT inclusive (SAR) per base unit. */
  price: z.number().min(0).max(9_999_999),
  cost_price: z.number().min(0).max(9_999_999),
  vat_rate: z.number().min(0).max(1),
  /** Legacy unit label/code; optional when `base_unit_id` or `units` is supplied. */
  unit: z.string().trim().min(1).max(32).optional(),
  stock_quantity: z.number().min(0),
  image: z.string().trim().max(255).optional(),
  color: z.string().trim().max(120).optional(),
  units: z.array(productUnitInputSchema).min(1).max(30).optional(),
});

export const createProductSchema = productFields.extend({
  vat_rate: productFields.shape.vat_rate.default(0.15),
  stock_quantity: productFields.shape.stock_quantity.default(0),
});

export const updateProductSchema = productFields.partial();

export const stockAdjustSchema = z.object({
  /** Unit the quantity is expressed in; the base unit is the default. */
  unit_id: idSchema.optional(),
  quantity: z.number().min(0).max(1_000_000),
  /** add = receive, remove = write-off, set = count correction. */
  mode: z.enum(['add', 'remove', 'set']).default('add'),
});

export type StockAdjustDto = z.infer<typeof stockAdjustSchema>;

export type ProductUnitInputDto = z.infer<typeof productUnitInputSchema>;
export type CreateProductDto = z.infer<typeof createProductSchema>;
export type UpdateProductDto = z.infer<typeof updateProductSchema>;
