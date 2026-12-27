import { z } from 'zod';
import { idSchema } from '../../common/validation.js';

export const quotationItemSchema = z.object({
  product_id: idSchema,
  unit_id: idSchema.optional(),
  quantity: z.number().positive().max(10_000),
  /** Optional edited sale price. When omitted the catalog price is used. */
  unit_price: z.number().min(0).max(9_999_999).optional(),
  /** Edited product name. Omitted = use the catalog name. Stored in quotation details only. */
  product_name: z.string().trim().max(180).optional(),
  discount_amount: z.number().min(0).default(0),
});

export const quotationPaymentSchema = z.object({
  method: z.enum(['cash', 'card', 'split']),
  cash_tendered: z.number().min(0).optional(),
  cash_amount: z.number().min(0).optional(),
  card_amount: z.number().min(0).optional(),
  card_ref: z.string().trim().max(64).optional(),
});

export const createQuotationSchema = z.object({
  /** Optional payment status for the quotation. */
  paid_status: z.enum(['Paid', 'Due']).optional(),
  /** The salesman (staff member) who prepared the quotation. */
  salesman_id: idSchema,
  /** Omit or null for the walk-in customer. */
  customer_id: z.string().trim().max(64).nullish(),
  customer_name: z.string().trim().max(180).optional(),
  items: z.array(quotationItemSchema).min(1).max(200),
  order_discount_amount: z.number().min(0).default(0),
  payment: quotationPaymentSchema,
});

export type CreateQuotationDto = z.infer<typeof createQuotationSchema>;

export const updateQuotationSchema = createQuotationSchema;

export type UpdateQuotationDto = z.infer<typeof updateQuotationSchema>;
