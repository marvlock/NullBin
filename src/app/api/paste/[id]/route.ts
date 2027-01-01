import { getCloudflareContext } from '@opennextjs/cloudflare'
import { NextRequest, NextResponse } from 'next/server'
import { isRateLimited } from '@/lib/rate-limit'
import { getPaste } from '@/lib/storage'

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { env } = getCloudflareContext()
    if (await isRateLimited(env.READ_LIMITER, request)) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait a minute and try again.' },
        { status: 429 }
      )
    }

    const { id } = await params
    const result = await getPaste(env.DB, id)

    if (result.status === 'missing') {
      return NextResponse.json({ error: 'Paste not found' }, { status: 404 })
    }
    if (result.status === 'expired') {
      return NextResponse.json(
        { error: 'Paste expired', expiredAt: new Date(result.expiredAt).toISOString() },
        { status: 410 }
      )
    }
    return NextResponse.json(result.paste, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Error fetching paste:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
