/**
 * For Better Auth's CLI only (`npm run auth:generate`), never deployed.
 *
 * The CLI reads our Better Auth setup to see which plugins we use, and writes the
 * SQL for the tables they need. It needs no real database or secret, so this file
 * passes placeholders. The real values come from the Worker's env at run time.
 */
import { DatabaseSync } from "node:sqlite";
import { createAuth } from "../src/auth/auth.ts";

export const auth = createAuth({
	BETTER_AUTH_URL: "http://localhost:8787",
	BETTER_AUTH_SECRET: "cli-only-placeholder-not-a-real-secret-000000",
	// An empty SQLite database in memory, which D1 is built on, so the CLI writes
	// SQLite SQL. It is thrown away when the CLI ends.
	// `as unknown as Env` because this stands in for the real D1 binding.
	AUTH_DB: new DatabaseSync(":memory:"),
} as unknown as Env);
