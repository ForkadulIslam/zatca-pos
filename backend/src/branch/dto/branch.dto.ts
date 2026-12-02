import { z } from 'zod';

const branchFields = z.object({
  company_id: z.string().trim().min(1).max(64),
  code: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(180),
  location: z.string().trim().min(1).max(255),
});

export const createBranchSchema = branchFields;
export const updateBranchSchema = branchFields.partial();

export type CreateBranchDto = z.infer<typeof createBranchSchema>;
export type UpdateBranchDto = z.infer<typeof updateBranchSchema>;
