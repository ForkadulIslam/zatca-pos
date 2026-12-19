import { z } from 'zod';
import { createPurchaseSchema } from './create-purchase.dto.js';

/** Editing a purchase accepts the same fields as creating one. */
export const updatePurchaseSchema = createPurchaseSchema;

export type UpdatePurchaseDto = z.infer<typeof updatePurchaseSchema>;
