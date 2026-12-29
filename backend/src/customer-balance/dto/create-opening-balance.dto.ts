import { z } from 'zod';
import { idSchema } from '../../common/validation.js';

const dateSchema = z.preprocess((val) => {
  if (typeof val === 'string' && val.includes('T')) return val.slice(0, 10);
  return val;
}, z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'transaction_date must be YYYY-MM-DD'));

export const createOpeningBalanceSchema = z.object({
  branch_id: idSchema,
  /** Salesman who made the entry. NULL for a company admin entry. */
  salesman_id: idSchema.nullish(),
  customer_id: idSchema,
  transaction_date: dateSchema,
  /** Opening balance amount (positive). */
  amount: z.number().positive().max(999_999_999),
  /** Whether the customer owes money (debit) or has credit. */
  side: z.enum(['debit', 'credit']).default('debit'),
  remarks: z.string().trim().max(500).nullish(),
});

export type CreateOpeningBalanceDto = z.infer<typeof createOpeningBalanceSchema>;
