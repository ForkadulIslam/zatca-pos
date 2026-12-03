import { z } from 'zod';

export const productQuerySchema = z.object({
  /** Optional category filter: 0 means "All Items". */
  category_id: z.coerce.number().int().nonnegative().optional(),
  q: z.string().trim().min(1).optional(),
});

export type ProductQuery = z.infer<typeof productQuerySchema>;
