import { z } from 'zod';

const companyFields = z.object({
  name: z.string().trim().min(1).max(180),
  vat_number: z.string().trim().min(1).max(15),
  crn: z.string().trim().min(1).max(20),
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

export const createCompanySchema = companyFields;
export const updateCompanySchema = companyFields.partial();

export type CreateCompanyDto = z.infer<typeof createCompanySchema>;
export type UpdateCompanyDto = z.infer<typeof updateCompanySchema>;
