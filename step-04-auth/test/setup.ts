import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";

// Every test file starts with an empty D1, so build Better Auth's tables first.
// applyD1Migrations skips migrations already applied, so running it again is safe.
await applyD1Migrations(env.AUTH_DB, env.TEST_MIGRATIONS);
