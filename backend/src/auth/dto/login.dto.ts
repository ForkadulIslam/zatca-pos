import { z } from 'zod';

/** Company admin login: the unique `company_info.login_id` plus its password. */
export const companyLoginSchema = z.object({
  login_id: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128),
});

/** Salesman login: the `salesman_info.code` plus its password. */
export const salesmanLoginSchema = z.object({
  code: z.string().trim().min(1).max(32),
  password: z.string().min(1).max(128),
});

export type CompanyLoginDto = z.infer<typeof companyLoginSchema>;
export type SalesmanLoginDto = z.infer<typeof salesmanLoginSchema>;
