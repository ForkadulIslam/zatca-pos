import { z } from 'zod';

export const productQuerySchema = z.object({
  category_id: z.string().trim().min(1).optional(),
  q: z.string().trim().min(1).optional(),
});

export type ProductQuery = z.infer<typeof productQuerySchema>;
