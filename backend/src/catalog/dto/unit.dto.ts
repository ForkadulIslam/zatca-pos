import { z } from 'zod';

const unitFields = z.object({
  code: z
    .string()
    .trim()
    .min(1)
    .max(32)
    .transform((v) => v.toUpperCase()),
  name_en: z.string().trim().min(1).max(64),
  name_ar: z.string().trim().min(1).max(64),
  allow_fraction: z.boolean().default(false),
});

export const createUnitSchema = unitFields;
export const updateUnitSchema = unitFields.partial();

export type CreateUnitDto = z.infer<typeof createUnitSchema>;
export type UpdateUnitDto = z.infer<typeof updateUnitSchema>;
