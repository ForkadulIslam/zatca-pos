import { z } from 'zod';
import { idSchema } from '../../common/validation.js';

export const matchBranchSchema = z.object({
  /** Local branch that owns this ZATCA device. */
  branch_id: idSchema,
  branch_product_key: z.string().trim().min(8).max(64),
});

export type MatchBranchDto = z.infer<typeof matchBranchSchema>;
