import { z } from 'zod';

export const matchBranchSchema = z.object({
  branch_product_key: z.string().trim().min(8).max(64),
});

export type MatchBranchDto = z.infer<typeof matchBranchSchema>;
