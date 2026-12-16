import { z } from 'zod';

const nullableText = (max: number) =>
  z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
    z.string().trim().max(max).nullable().optional(),
  );

const companyFields = z.object({
  name: z.string().trim().min(1).max(180),
  vat_number: z.string().trim().min(1).max(15),
  crn: z.string().trim().min(1).max(20),
  phone: nullableText(32),
  custom_id: z.string().trim().min(1).max(64),
  model: z.string().trim().min(1).max(180),
  industry: z.string().trim().min(1).max(180),
  city: z.string().trim().min(1).max(120),
  city_subdivision: z.string().trim().min(1).max(120),
  street: z.string().trim().min(1).max(180),
  building: z.string().trim().min(1).max(20),
  postal: z.string().trim().min(1).max(20),
  plot: z.string().trim().min(1).max(20),
});

/** Company admin credentials. `login_id` is unique across companies. */
const credentials = {
  login_id: z.string().trim().min(1).max(64),
  password: z.string().min(8).max(128),
};

// A new company must be created with an admin login so it can sign in.
export const createCompanySchema = companyFields.extend(credentials);

export const updateCompanySchema = companyFields
  .partial()
  .extend({ login_id: credentials.login_id.optional(), password: credentials.password.optional() });

export type CreateCompanyDto = z.infer<typeof createCompanySchema>;
export type UpdateCompanyDto = z.infer<typeof updateCompanySchema>;
