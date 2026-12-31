// One-time export of live pastes from MongoDB to SQL for D1. See README.
import { writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

// D1 rejects SQL statements over 100 KB, so long pastes are written in pieces.
const CHUNK = 90_000
const text = (value) => (value == null ? 'NULL' : `CAST(X'${Buffer.from(String(value)).toString('hex')}' AS TEXT)`)
const base64 = (value) => {
  if (!/^[A-Za-z0-9+/=]*$/.test(value)) throw new Error('not base64')
  return `'${value}'`
}

/** Safe to run twice: REPLACE resets the row before the remaining pieces are appended. */
export function pasteToSql(paste) {
  const expiresAt = paste.expiresAt ? new Date(paste.expiresAt).getTime() : 'NULL'
  const statements = [
    `INSERT OR REPLACE INTO pastes (id, title, content, language, created_at, expires_at, iv, salt, password_protected, view_count) VALUES (${[
      text(paste.id),
      text(paste.title),
      base64(paste.content.slice(0, CHUNK)),
      text(paste.language),
      Number(paste.createdAt),
      expiresAt,
      base64(paste.iv),
      paste.salt ? base64(paste.salt) : 'NULL',
      paste.passwordProtected ? 1 : 0,
      Number(paste.viewCount) || 0,
    ].join(', ')});`,
  ]
  for (let i = CHUNK; i < paste.content.length; i += CHUNK) {
    statements.push(
      `UPDATE pastes SET content = content || ${base64(paste.content.slice(i, i + CHUNK))} WHERE id = ${text(paste.id)};`
    )
  }
  return statements.join('\n')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { MongoClient } = await import('mongodb')
  const client = await MongoClient.connect(process.env.MONGODB_URI)
  const pastes = await client
    .db(process.env.MONGODB_DB || 'nullbin')
    .collection('pastes')
    .find({ $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] })
    .toArray()
  await client.close()

  const sql = []
  for (const paste of pastes) {
    try {
      if (paste.content.length > 1_900_000) throw new Error('over the D1 row limit')
      sql.push(pasteToSql(paste))
    } catch (error) {
      console.warn(`Skipped ${paste.id}: ${error.message}`)
    }
  }
  await writeFile('mongo-export.sql', sql.join('\n') + '\n')
  console.log(`Wrote ${sql.length} of ${pastes.length} live pastes to mongo-export.sql`)
}
