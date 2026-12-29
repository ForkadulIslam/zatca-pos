import { z } from 'zod';
import { idSchema } from '../../common/validation.js';

const dateOnly = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/);

export const customerStatementQuerySchema = z.object({
  customer_id: idSchema,
  from: dateOnly.optional(),
  to: dateOnly.optional(),
  salesman_id: idSchema.optional(),
  branch_id: idSchema.optional(),
});

export type CustomerStatementQuery = z.infer<typeof customerStatementQuerySchema>;
