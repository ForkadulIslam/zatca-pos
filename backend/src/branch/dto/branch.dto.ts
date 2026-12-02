import { z } from 'zod';
import { idSchema } from '../../common/validation.js';

const branchFields = z.object({
  company_id: idSchema,
  code: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(180),
  location: z.string().trim().min(1).max(255),
});

export const createBranchSchema = branchFields;
export const updateBranchSchema = branchFields.partial();
export const branchQuerySchema = z.object({
  company_id: idSchema.optional(),
});

export type CreateBranchDto = z.infer<typeof createBranchSchema>;
export type UpdateBranchDto = z.infer<typeof updateBranchSchema>;
export type BranchQuery = z.infer<typeof branchQuerySchema>;
