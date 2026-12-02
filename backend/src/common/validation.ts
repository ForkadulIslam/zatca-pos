import { z } from 'zod';

/** A positive integer id. Coerces the strings that arrive in query params. */
export const idSchema = z.coerce.number().int().positive();
