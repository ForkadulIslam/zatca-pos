import { z } from 'zod';

const salesmanFields = z.object({
  company_id: z.string().trim().min(1).max(64),
  branch_id: z.string().trim().min(1).max(64),
  code: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(180),
  phone: z.string().trim().min(1).max(32),
});

export const createSalesmanSchema = salesmanFields;
export const updateSalesmanSchema = salesmanFields.partial();

export type CreateSalesmanDto = z.infer<typeof createSalesmanSchema>;
export type UpdateSalesmanDto = z.infer<typeof updateSalesmanSchema>;
