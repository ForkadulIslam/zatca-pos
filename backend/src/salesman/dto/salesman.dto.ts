import { z } from 'zod';
import { idSchema } from '../../common/validation.js';

/**
 * `password` defaults so a salesman created without one can sign in right away;
 * updates leave it optional so editing a row never resets the login.
 */
const passwordSchema = z.string().min(8).max(128);

/** Password given to a salesman created without one (`POST /api/salesmen`). */
export const DEFAULT_SALESMAN_PASSWORD = '12345678';

const salesmanFields = z.object({
  company_id: idSchema,
  branch_id: idSchema,
  code: z.string().trim().min(1).max(32),
  name: z.string().trim().min(1).max(180),
  phone: z.string().trim().min(1).max(32),
});

export const createSalesmanSchema = salesmanFields.extend({
  password: passwordSchema.default(DEFAULT_SALESMAN_PASSWORD),
});
// Built from `salesmanFields`, not from the create schema: `.partial()` keeps a
// field's default, which would reset the password on every update without one.
export const updateSalesmanSchema = salesmanFields
  .partial()
  .extend({ password: passwordSchema.optional() });
export const salesmanQuerySchema = z.object({
  company_id: idSchema.optional(),
  branch_id: idSchema.optional(),
});

export type CreateSalesmanDto = z.infer<typeof createSalesmanSchema>;
export type UpdateSalesmanDto = z.infer<typeof updateSalesmanSchema>;
export type SalesmanQuery = z.infer<typeof salesmanQuerySchema>;
