import { z } from 'zod';
import { idSchema } from '../../common/validation.js';

const dateSchema = z.preprocess((val) => {
  if (typeof val === 'string' && val.includes('T')) return val.slice(0, 10);
  return val;
}, z.string().trim().regex(/^\\d{4}-\\d{2}-\\d{2}$/, 'transaction_date must be YYYY-MM-DD'));

export const createCustomerBalanceSchema = z.object({
  branch_id: idSchema.nullish(),
  salesman_id: idSchema.nullish(),
  customer_id: idSchema.nullish(),
  transaction_type: z.enum([
    'Opening Balance',
    'Oening Balance',
    'INV Case Sale',
    'INV Credit Sale',
    'RET Cash Sale',
    'RET Credit Sale',
    'Receipt Voucher',
  ]),
  transaction_number: z.string().trim().min(1).max(128),
  transaction_date: dateSchema,
  debit: z.number().min(0).max(999_999_999).default(0),
  credit: z.number().min(0).max(999_999_999).default(0),
  remarks: z.string().trim().max(500).nullish(),
});

export type CreateCustomerBalanceDto = z.infer<typeof createCustomerBalanceSchema>;
