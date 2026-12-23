import { z } from 'zod';
import { idSchema } from '../../common/validation.js';

/** Date as `YYYY-MM-DD`. */
const dateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'voucher_date must be YYYY-MM-DD');

export const createReceiptVoucherSchema = z.object({
  voucher_date: dateSchema,
  branch_id: idSchema,
  /** Salesman who made the entry. NULL for a company admin entry. */
  salesman_id: idSchema.nullish(),
  customer_id: idSchema.nullish(),
  /** Amount received. Stored in `credit` (and `debit`, so the entry balances). */
  received_amount: z.number().positive().max(999_999_999),
  /** Amount still owed by the customer after this receipt. Stored in `balance_due`. */
  due_amount: z.number().min(0).max(999_999_999).default(0),
  description: z.string().trim().max(500).nullish(),
  /** Account code picked from `account_links`. */
  debit_account_code: z.string().trim().min(1).max(16),
  debit_account_name: z.string().trim().max(180).nullish(),
});

export type CreateReceiptVoucherDto = z.infer<typeof createReceiptVoucherSchema>;
