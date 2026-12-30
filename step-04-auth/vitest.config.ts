import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vite-plus";

// The same SQL files that build the real sign-in database, read once here and
// applied to each test file's own empty D1 by test/setup.ts.
const migrations = await readD1Migrations("migrations");

export default defineConfig({
	plugins: [
		cloudflareTest({
			config: true,
			miniflare: {
				bindings: {
					// A fake value used only in tests, never the real secret, which
					// is set with `cf workers secrets update` and in .dev.vars.
					BETTER_AUTH_SECRET: "test-only-secret-not-used-anywhere-else-0123456789",
					TEST_MIGRATIONS: migrations,
				},
			},
		}),
	],
	test: {
		setupFiles: ["./test/setup.ts"],
		// Better Auth is a large package, and the first request in a test file
		// loads it, which can take more than Vitest's default 5 seconds.
		testTimeout: 30_000,
	},
});
