import type { RateLimit } from '@cloudflare/workers-types'
import type { NextRequest } from 'next/server'

/** The IP is only used as a short-lived counter key; it is never stored with a paste. */
export async function isRateLimited(limiter: RateLimit, request: NextRequest): Promise<boolean> {
  const key = request.headers.get('cf-connecting-ip') ?? 'unknown'
  const { success } = await limiter.limit({ key })
  return !success
}
