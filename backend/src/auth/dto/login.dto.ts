import { z } from 'zod';

export const loginSchema = z
  .object({
    pin: z.string().regex(/^\d{4}$/, 'PIN must be 4 digits').optional(),
    email: z.email().optional(),
    password: z.string().min(4).optional(),
  })
  .refine((body) => body.pin !== undefined || (body.email !== undefined && body.password !== undefined), {
    message: 'Provide a PIN, or an email and password',
  });

export type LoginDto = z.infer<typeof loginSchema>;
