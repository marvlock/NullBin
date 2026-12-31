# NullBin

Encrypted pastes. No accounts.

Write something. Encrypt it in the browser. Share the link.

## What it stores

The server gets ciphertext, an expiry time, the language, and a view count. Titles are encrypted with the content.

The decryption key is kept after `#` in the URL. URL fragments are not sent in HTTP requests.

Password-protected pastes derive their key with PBKDF2 and AES-256-GCM.

## Run it

```bash
npm install
npm run db:migrate:local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Pastes go to a local D1 database in `.wrangler/`. No environment variables are needed.

## Deploy

The app runs on Cloudflare Workers with a D1 database. A scheduled job deletes expired pastes every five minutes.

```bash
npx wrangler login
npx wrangler d1 create nullbin   # put the printed id in wrangler.jsonc
npm run db:migrate
npm run deploy
```

### Moving pastes from MongoDB

`.env` files are bundled into the Worker, so keep the MongoDB login in `.env.mongo`.

```bash
mv .env .env.mongo
npm install --no-save mongodb
node --env-file=.env.mongo scripts/export-mongo.mjs
npx wrangler d1 execute nullbin --remote --file mongo-export.sql
```

Existing links keep working on the same domain.

## Commands

```bash
npm run dev      # Next.js dev server
npm run preview  # production build in the local Workers runtime
npm run deploy
npm test
npm run lint
```

## Stack

Next.js · React · TypeScript · Cloudflare Workers · D1 · OpenNext · Web Crypto · Shiki

## Notes

- Don’t share a paste URL with people you don’t trust. The link holds the key.
- Expired pastes are deleted automatically.
- Pastes can be up to 1 MB.
- There is no account recovery. If the link or password is gone, the paste is gone.
