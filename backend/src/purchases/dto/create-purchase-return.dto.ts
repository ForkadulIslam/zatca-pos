import { z } from 'zod';
import { idSchema } from '../../common/validation.js';

export const purchaseReturnItemSchema = z.object({
  original_detail_id: idSchema,
  /** Quantity in the unit the line was purchased in. */
  return_quantity: z.number().positive().max(1_000_000),
});

export const createPurchaseReturnSchema = z.object({
  original_purchase_id: idSchema,
  return_reason: z.string().trim().max(255).optional(),
  items: z.array(purchaseReturnItemSchema).min(1).max(200),
});

export type CreatePurchaseReturnDto = z.infer<typeof createPurchaseReturnSchema>;
