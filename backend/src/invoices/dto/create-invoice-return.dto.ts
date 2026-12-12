import { z } from 'zod';
import { idSchema } from '../../common/validation.js';
import { paymentSchema } from './create-invoice.dto.js';

export const invoiceReturnItemSchema = z.object({
  original_detail_id: idSchema,
  return_quantity: z.number().positive().max(10_000),
  /**
   * Unit the `return_quantity` is given in. Omit it to use the unit the line
   * was sold in, which keeps old clients and old behaviour unchanged.
   */
  return_unit_id: idSchema.optional(),
});

export const createInvoiceReturnSchema = z.object({
  original_invoice_id: idSchema,
  salesman_id: idSchema,
  paid_status: z.enum(['Paid', 'Due']).optional(),
  return_reason: z.string().trim().max(255).optional(),
  items: z.array(invoiceReturnItemSchema).min(1).max(200),
  payment: paymentSchema.optional(),
});

export type CreateInvoiceReturnDto = z.infer<typeof createInvoiceReturnSchema>;
