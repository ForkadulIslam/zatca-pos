import { z } from 'zod';
import { idSchema } from '../../common/validation.js';

const productFields = z.object({
  name_en: z.string().trim().min(1).max(180),
  name_ar: z.string().trim().min(1).max(180),
  barcode: z.string().trim().min(1).max(64),
  sku: z.string().trim().min(1).max(64),
  category_id: idSchema,
  /** Selling price, VAT inclusive (SAR). */
  price: z.number().min(0).max(9_999_999),
  cost_price: z.number().min(0).max(9_999_999),
  vat_rate: z.number().min(0).max(1),
  unit: z.enum(['piece', 'kg', 'pack', 'box', 'liter']),
  stock_quantity: z.number().int().min(0),
  image: z.string().trim().max(255).optional(),
  color: z.string().trim().max(120).optional(),
});

export const createProductSchema = productFields.extend({
  vat_rate: productFields.shape.vat_rate.default(0.15),
  stock_quantity: productFields.shape.stock_quantity.default(0),
});

export const updateProductSchema = productFields.partial();

export type CreateProductDto = z.infer<typeof createProductSchema>;
export type UpdateProductDto = z.infer<typeof updateProductSchema>;
