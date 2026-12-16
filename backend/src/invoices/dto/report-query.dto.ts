import { z } from 'zod';
import { idSchema } from '../../common/validation.js';

const dateOnly = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/);

export const dayWiseReportQuerySchema = z.object({
  from: dateOnly.optional(),
  to: dateOnly.optional(),
  salesman_id: idSchema.optional(),
  branch_id: idSchema.optional(),
});

export type DayWiseReportQuery = z.infer<typeof dayWiseReportQuerySchema>;

export const dayWiseReportDetailsQuerySchema = dayWiseReportQuerySchema.extend({
  kind: z.enum(['sales', 'returns', 'all']).default('all'),
});

export type DayWiseReportDetailsQuery = z.infer<typeof dayWiseReportDetailsQuerySchema>;
