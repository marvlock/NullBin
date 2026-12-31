import { expiryOptions } from './expiry.ts'

/** Largest paste, in UTF-8 bytes before encryption. */
export const MAX_CONTENT_BYTES = 1024 * 1024
export const MAX_TITLE_LENGTH = 200

// Base64 of the content plus room for the title header and the GCM tag.
// Stays under D1's 2 MB row limit.
const MAX_CIPHERTEXT_LENGTH = Math.ceil((MAX_CONTENT_BYTES + 4096) / 3) * 4
export const MAX_BODY_LENGTH = MAX_CIPHERTEXT_LENGTH + 1024

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/

export interface NewPaste {
  content: string
  language: string
  expiresInMs: number | null
  iv: string
  salt: string | null
}

export function parsePasteRequest(body: unknown): NewPaste | { error: string } {
  if (typeof body !== 'object' || body === null) return { error: 'Expected a JSON object' }
  const { content, language, expiry, iv, salt } = body as Record<string, unknown>

  if (typeof content !== 'string' || !BASE64.test(content)) return { error: 'Invalid content' }
  if (content.length > MAX_CIPHERTEXT_LENGTH) return { error: 'Paste is too large' }
  if (typeof language !== 'string' || !/^[a-z]{1,20}$/.test(language)) return { error: 'Invalid language' }
  // 12-byte IV and 16-byte salt, base64 encoded
  if (typeof iv !== 'string' || iv.length !== 16 || !BASE64.test(iv)) return { error: 'Invalid iv' }
  if (salt !== undefined && (typeof salt !== 'string' || salt.length !== 24 || !BASE64.test(salt))) {
    return { error: 'Invalid salt' }
  }
  const option = expiryOptions.find((o) => o.value === expiry)
  if (!option) return { error: 'Invalid expiry' }

  return { content, language, expiresInMs: option.ms, iv, salt: salt ?? null }
}
