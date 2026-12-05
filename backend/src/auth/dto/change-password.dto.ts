import { z } from 'zod';

/** New password rules match the company and salesman create DTOs. */
const newPasswordSchema = z.string().min(8).max(128);

/**
 * Both roles prove ownership with the current password before the stored hash is
 * replaced, so an intercepted bearer token alone cannot lock the owner out.
 */
export const changePasswordSchema = z.object({
  current_password: z.string().min(1).max(128),
  new_password: newPasswordSchema,
});

export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;
