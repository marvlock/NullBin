import type { D1Database } from '@cloudflare/workers-types'
import type { NewPaste } from './paste-request'
import { generateId } from './utils'

export interface Paste {
  id: string
  title: string | null
  content: string
  language: string
  createdAt: number
  expiresAt: number | null
  iv: string
  salt: string | null
  passwordProtected: boolean
  viewCount: number
}

interface PasteRow {
  id: string
  title: string | null
  content: string
  language: string
  created_at: number
  expires_at: number | null
  iv: string
  salt: string | null
  password_protected: number
  view_count: number
}

export type GetPasteResult =
  | { status: 'found'; paste: Paste }
  | { status: 'expired'; expiredAt: number }
  | { status: 'missing' }

export async function createPaste(db: D1Database, data: NewPaste): Promise<string> {
  const id = generateId()
  const now = Date.now()
  await db
    .prepare(
      `INSERT INTO pastes (id, content, language, created_at, expires_at, iv, salt, password_protected)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      data.content,
      data.language,
      now,
      data.expiresInMs === null ? null : now + data.expiresInMs,
      data.iv,
      data.salt,
      data.salt ? 1 : 0
    )
    .run()
  return id
}

/** Fetches a live paste and counts the view. */
export async function getPaste(db: D1Database, id: string): Promise<GetPasteResult> {
  const row = await db
    .prepare(
      `UPDATE pastes SET view_count = view_count + 1
       WHERE id = ? AND (expires_at IS NULL OR expires_at > ?)
       RETURNING *`
    )
    .bind(id, Date.now())
    .first<PasteRow>()

  if (row) {
    return {
      status: 'found',
      paste: {
        id: row.id,
        title: row.title,
        content: row.content,
        language: row.language,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        iv: row.iv,
        salt: row.salt,
        passwordProtected: row.password_protected === 1,
        viewCount: row.view_count,
      },
    }
  }

  // Expired but not yet removed by the scheduled cleanup.
  const expired = await db
    .prepare('DELETE FROM pastes WHERE id = ? AND expires_at <= ? RETURNING expires_at')
    .bind(id, Date.now())
    .first<{ expires_at: number }>()
  return expired ? { status: 'expired', expiredAt: expired.expires_at } : { status: 'missing' }
}

export async function deleteExpiredPastes(db: D1Database): Promise<number> {
  const result = await db.prepare('DELETE FROM pastes WHERE expires_at <= ?').bind(Date.now()).run()
  return result.meta.changes
}
