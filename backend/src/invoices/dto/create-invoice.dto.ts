import { z } from 'zod';
import { idSchema } from '../../common/validation.js';

export const invoiceItemSchema = z.object({
  product_id: idSchema,
  unit_id: idSchema.optional(),
  quantity: z.number().positive().max(10_000),
  /** Sale price of one unit. Omitted = use the catalog price. */
  unit_price: z.number().min(0).max(9_999_999).optional(),
  /** Edited product name. Omitted = use the catalog name. Stored in invoice details only. */
  product_name: z.string().trim().max(180).optional(),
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
  /** Optional payment status for ERP invoices. */
  paid_status: z.enum(['Paid', 'Due']).optional(),
  /** The salesman (staff member) who completed the sale. */
  salesman_id: idSchema,
  /** Omit or null for the walk-in customer. */
  customer_id: z.string().trim().max(64).nullish(),
  customer_name: z.string().trim().max(180).optional(),
  items: z.array(invoiceItemSchema).min(1).max(200),
  order_discount_amount: z.number().min(0).default(0),
  payment: paymentSchema,
  /**
   * Client request id. When a retry sends the same key, the server returns the
   * invoice it already saved and does not deduct stock a second time.
   */
  idempotency_key: z.string().trim().min(8).max(64).optional(),
});

export type CreateInvoiceDto = z.infer<typeof createInvoiceSchema>;

/** Editing never changes where the sale happened (`invoice_type`). */
export const updateInvoiceSchema = createInvoiceSchema.omit({
  invoice_type: true,
  idempotency_key: true,
});

export type UpdateInvoiceDto = z.infer<typeof updateInvoiceSchema>;
