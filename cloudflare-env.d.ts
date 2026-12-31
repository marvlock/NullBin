import type { D1Database, RateLimit } from "@cloudflare/workers-types";

declare global {
  // Bindings declared in wrangler.jsonc.
  interface CloudflareEnv {
    DB: D1Database;
    CREATE_LIMITER: RateLimit;
    READ_LIMITER: RateLimit;
  }
}
