import { z } from 'zod';

export const invoiceItemSchema = z.object({
  product_id: z.string().min(1),
  quantity: z.number().positive().max(10_000),
  discount_amount: z.number().min(0).default(0),
});

export const paymentSchema = z.object({
  method: z.enum(['cash', 'card', 'split']),
  cash_tendered: z.number().min(0).optional(),
  cash_amount: z.number().min(0).optional(),
  card_amount: z.number().min(0).optional(),
  card_ref: z.string().trim().max(64).optional(),
});

export const createInvoiceSchema = z.object({
  /** POS screen sends POS (default); the ERP module will send ERP. */
  invoice_type: z.enum(['POS', 'ERP']).default('POS'),
  cashier_id: z.string().min(1),
  /** Omit or null for the walk-in customer. */
  customer_id: z.string().trim().max(64).nullish(),
  customer_name: z.string().trim().max(120).optional(),
  items: z.array(invoiceItemSchema).min(1).max(200),
  order_discount_amount: z.number().min(0).default(0),
  payment: paymentSchema,
});

export type CreateInvoiceDto = z.infer<typeof createInvoiceSchema>;
