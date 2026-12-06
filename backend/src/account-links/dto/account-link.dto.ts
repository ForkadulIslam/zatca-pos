import { z } from 'zod';

/** Payload: { [parent]: { [child]: accountCode } } */
export const accountLinksSchema = z.record(
  z.string().trim().min(1).max(100),
  z.record(z.string().trim().min(1).max(100), z.string().trim().max(64)),
);

export type AccountLinksDto = z.infer<typeof accountLinksSchema>;
