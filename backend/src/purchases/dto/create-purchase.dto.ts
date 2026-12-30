import { z } from 'zod';
import { idSchema } from '../../common/validation.js';

export const purchaseItemSchema = z.object({
  product_id: idSchema,
  /** Packaging unit bought (e.g. CTN). Defaults to the purchase unit. */
  unit_id: idSchema.optional(),
  quantity: z.number().positive().max(1_000_000),
  /** Cost of one unit, excluding VAT. */
  unit_cost: z.number().min(0).max(9_999_999),
  /** Line discount, excluding VAT. */
  discount_amount: z.number().min(0).default(0),
});

export const createPurchaseSchema = z.object({
  supplier_id: idSchema,
  /** Salesman who made the entry. NULL for a company admin entry. */
  salesman_id: idSchema.nullish(),
  /** The supplier's own invoice number, when available. */
  supplier_invoice_no: z.string().trim().max(64).nullish(),
  paid_status: z.enum(['Paid', 'Due']).default('Paid'),
  payment_method: z.enum(['cash', 'card', 'bank']).default('cash'),
  notes: z.string().trim().max(500).nullish(),
  items: z.array(purchaseItemSchema).min(1).max(200),
});

export type CreatePurchaseDto = z.infer<typeof createPurchaseSchema>;
