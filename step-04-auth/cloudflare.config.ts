import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

// `mode` is "development" for `npm run dev`, "test" for `npm test`, and
// "production" (or unset) when building and deploying.
export default defineConfig(({ mode }) => {
	const local = mode === "development" || mode === "test";
	return {
		worker: {
			name: "learn-mcp-step-04",
			// Today's date in UTC when this step was created (a local date ahead of UTC is rejected).
			compatibilityDate: "2026-12-29",
			entrypoint,
			env: {
				// The notes live in Workers KV, which every copy of the Worker can read.
				// This step has its own namespace, so it never touches step 02's or step 03's data.
				NOTES: bindings.kv({ id: "6e58afe258ed40ef80da075b32472dcc" }),
				// Sign-in data only (users, sessions, companies, approved apps), for Better Auth.
				// Business data never goes here: from step 5 it lives in Neon.
				AUTH_DB: bindings.d1({ id: "e00d0c2a-7f82-4206-a928-2611f9c2092b" }),
				// This server's own address: the sign-in server's issuer, and the base of
				// the /mcp audience in every token. It must match the address the server is
				// reached at, so it is localhost:8787 locally (see vite.config.ts).
				BETTER_AUTH_URL: bindings.text(
					local ? "http://localhost:8787" : "https://learn-mcp-step-04.rameshajaved1.workers.dev",
				),
				// Signs sessions and tokens. Only its name is here: the value is set with
				// `cf workers secrets update BETTER_AUTH_SECRET`, and locally in .dev.vars.
				BETTER_AUTH_SECRET: bindings.secret(),
			},
		},
	};
});
