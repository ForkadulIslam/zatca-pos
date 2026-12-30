import { z } from 'zod';
import { idSchema } from '../../common/validation.js';

/** Date as `YYYY-MM-DD`. */
const dateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'voucher_date must be YYYY-MM-DD');

export const createPaymentVoucherSchema = z.object({
  voucher_date: dateSchema,
  branch_id: idSchema,
  /** Salesman who made the entry. NULL for a company admin entry. */
  salesman_id: idSchema.nullish(),
  supplier_id: idSchema.nullish(),
  /** Amount paid. Stored in `debit`. */
  paid_amount: z.number().positive().max(999_999_999),
  /** Amount still owed (kept 0 for now). Stored in `balance_due`. */
  due_amount: z.number().min(0).max(999_999_999).default(0),
  description: z.string().trim().max(500).nullish(),
  /** Account code picked from `account_links` for the credit side. */
  credit_account_code: z.string().trim().min(1).max(16),
  credit_account_name: z.string().trim().max(180).nullish(),
});

export type CreatePaymentVoucherDto = z.infer<typeof createPaymentVoucherSchema>;