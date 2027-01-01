// OpenNext copies .env files into the deployed Worker, so stop if one still holds the MongoDB login.
import { readdirSync, readFileSync } from 'node:fs'

const files = ['.env', '.env.local', '.env.production', '.env.production.local']
const leaking = readdirSync('.').filter((f) => files.includes(f) && readFileSync(f, 'utf8').includes('MONGODB_URI'))
if (leaking.length) {
  console.error(`${leaking.join(', ')} contains MONGODB_URI and would be uploaded to Cloudflare. Rename it to .env.mongo first.`)
  process.exit(1)
}
