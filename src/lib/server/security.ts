import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { EDIT_KEY_PEPPER } from '$app/env/private';
import { z } from 'zod';

export const MAX_CONTENT_BYTES = 1_000_000;
export const MAX_TITLE_CHARS = 200;
export const MAX_OCR_CHARS = 2000;

export function checkbox(value: FormDataEntryValue | null): boolean {
  return value === 'on';
}

const pepper = EDIT_KEY_PEPPER;

export const editKeySchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{32,64}$/)
  .max(64);

export const createSchema = z
  .object({
    title: z.string().max(MAX_TITLE_CHARS).default(''),
    content: z.string().min(1).max(MAX_CONTENT_BYTES),
    retention: z.enum(['1h', '24h', '7d', '30d']).default('24h'),
    antiCopy: z.boolean().default(false),
    antiOcr: z.boolean().default(false),
    isCode: z.boolean().default(false)
  })
  .strict();

export const editSchema = z
  .object({
    key: editKeySchema,
    title: z.string().max(MAX_TITLE_CHARS).default(''),
    content: z.string().min(1).max(MAX_CONTENT_BYTES)
  })
  .strict();

export function newEditKey(): string {
  return randomBytes(32).toString('base64url');
}

export function hashEditKey(key: string): string {
  return createHmac('sha256', pepper).update(key).digest('hex');
}

export function verifyEditKey(key: string, expectedHash: string): boolean {
  if (!editKeySchema.safeParse(key).success) return false;
  const actual = Buffer.from(hashEditKey(key), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function byteLength(value: string): number {
  return Buffer.byteLength(value, 'utf8');
}
