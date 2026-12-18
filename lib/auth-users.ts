import type { Db } from 'mongodb';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: unknown): string {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email);
}

/** Case-insensitive lookup so sign-in matches the address stored at registration. */
export function findAuthUserByEmail(db: Db, email: string) {
  const normalized = normalizeEmail(email);
  const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return db.collection('authusers').findOne({
    email: { $regex: `^${escaped}$`, $options: 'i' },
  });
}
