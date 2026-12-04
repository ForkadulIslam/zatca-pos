import { z } from 'zod';

const nullableText = (max: number) =>
  z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
    z.string().trim().max(max).nullable().optional(),
  );

const nullableEmail = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
  z.string().trim().email().max(180).nullable().optional(),
);

const customerFields = z.object({
  name: z.string().trim().min(1).max(180),
  vat_number: z.string().trim().min(1).max(15),
  street: z.string().trim().min(1).max(180),
  building: z.string().trim().min(1).max(20),
  city: z.string().trim().min(1).max(120),
  postal: z.string().trim().min(1).max(20),
  city_subdivision: z.string().trim().min(1).max(120),
  plot: z.string().trim().min(1).max(20),
  crn: z.string().trim().min(1).max(20),
  phone: nullableText(32),
  email: nullableEmail,
});

export const createCustomerSchema = customerFields;
export const updateCustomerSchema = customerFields.partial();

export type CreateCustomerDto = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerDto = z.infer<typeof updateCustomerSchema>;
