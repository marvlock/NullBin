import { getCloudflareContext } from '@opennextjs/cloudflare'
import { NextRequest, NextResponse } from 'next/server'
import { MAX_BODY_LENGTH, parsePasteRequest } from '@/lib/paste-request'
import { isRateLimited } from '@/lib/rate-limit'
import { createPaste } from '@/lib/storage'

const fail = (error: string, status: number) => NextResponse.json({ error }, { status })

export async function POST(request: NextRequest) {
  try {
    const { env } = getCloudflareContext()
    if (await isRateLimited(env.CREATE_LIMITER, request)) {
      return fail('Too many pastes. Please wait a minute and try again.', 429)
    }

    // Other sites cannot send this content type without a CORS preflight, which we do not allow.
    if (!request.headers.get('content-type')?.startsWith('application/json')) {
      return fail('Expected application/json', 415)
    }
    if (Number(request.headers.get('content-length')) > MAX_BODY_LENGTH) {
      return fail('Paste is too large', 413)
    }
    const text = await request.text()
    if (text.length > MAX_BODY_LENGTH) return fail('Paste is too large', 413)

    let body: unknown
    try {
      body = JSON.parse(text)
    } catch {
      return fail('Invalid JSON in request body', 400)
    }

    const paste = parsePasteRequest(body)
    if ('error' in paste) return fail(paste.error, 400)

    return NextResponse.json({ id: await createPaste(env.DB, paste) })
  } catch (error) {
    console.error('Error creating paste:', error)
    return fail('Failed to create paste', 500)
  }
}
