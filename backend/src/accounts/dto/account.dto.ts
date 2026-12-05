import { z } from 'zod';
import { idSchema } from '../../common/validation.js';

/**
 * `parent_id` is optional: omit it for one of the level-1 classes. The level is
 * never sent by the client; it is derived from the parent (or defaults to 1).
 */
export const createAccountSchema = z.object({
  /** Hierarchical code: 1, 2, 4 or 7 digits depending on the level. */
  code: z
    .string()
    .trim()
    .min(1)
    .max(16)
    .regex(/^\d+$/, 'Account code must contain digits only'),
  name: z.string().trim().min(1).max(150),
  parent_id: idSchema.nullish(),
});

export type CreateAccountDto = z.infer<typeof createAccountSchema>;
