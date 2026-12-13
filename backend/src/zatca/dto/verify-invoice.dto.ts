import { z } from 'zod';

export const verifyInvoiceSchema = z.object({
  /** Branch `unit_id` from the ZATCA match-branch step. */
  unit_id: z.coerce.number().int().positive(),
});

export type VerifyInvoiceDto = z.infer<typeof verifyInvoiceSchema>;
