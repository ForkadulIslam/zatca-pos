import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/**
 * Password hashing for company admin and salesman logins.
 *
 * Passwords are stored as `scrypt$<salt hex>$<hash hex>` so no plain text ever
 * reaches the database. `scrypt` ships with Node, so no native dependency is
 * needed; the salt makes identical passwords hash differently.
 */

const SCHEME = 'scrypt';
const SALT_BYTES = 16;
const KEY_BYTES = 64;

export function hashPassword(plain: string): string {
  const salt = randomBytes(SALT_BYTES);
  const derived = scryptSync(plain, salt, KEY_BYTES);
  return `${SCHEME}$${salt.toString('hex')}$${derived.toString('hex')}`;
}

/** Constant-time check of a plain password against a stored hash. */
export function verifyPassword(plain: string, stored: string | null | undefined): boolean {
  if (!stored) return false;

  const [scheme, saltHex, hashHex] = stored.split('$');
  if (scheme !== SCHEME || !saltHex || !hashHex) return false;

  const expected = Buffer.from(hashHex, 'hex');
  if (expected.length === 0) return false;

  const derived = scryptSync(plain, Buffer.from(saltHex, 'hex'), expected.length);
  return timingSafeEqual(expected, derived);
}
