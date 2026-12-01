import { z } from 'zod';

const categoryFields = z.object({
  name_en: z.string().trim().min(1).max(180),
  name_ar: z.string().trim().min(1).max(180),
  icon: z.string().trim().max(60).optional(),
});

export const createCategorySchema = categoryFields;
export const updateCategorySchema = categoryFields.partial();

export type CreateCategoryDto = z.infer<typeof createCategorySchema>;
export type UpdateCategoryDto = z.infer<typeof updateCategorySchema>;
