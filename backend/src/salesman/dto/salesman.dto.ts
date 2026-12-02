import { z } from 'zod';
import { idSchema } from '../../common/validation.js';

const salesmanFields = z.object({
  company_id: idSchema,
  branch_id: idSchema,
  code: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(180),
  phone: z.string().trim().min(1).max(32),
});

export const createSalesmanSchema = salesmanFields;
export const updateSalesmanSchema = salesmanFields.partial();
export const salesmanQuerySchema = z.object({
  company_id: idSchema.optional(),
  branch_id: idSchema.optional(),
});

export type CreateSalesmanDto = z.infer<typeof createSalesmanSchema>;
export type UpdateSalesmanDto = z.infer<typeof updateSalesmanSchema>;
export type SalesmanQuery = z.infer<typeof salesmanQuerySchema>;
