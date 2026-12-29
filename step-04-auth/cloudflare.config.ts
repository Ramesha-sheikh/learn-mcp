import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "learn-mcp-step-04",
		// Today's date in UTC when this step was created (a local date ahead of UTC is rejected).
		compatibilityDate: "2026-12-29",
		entrypoint,
		env: {
			// The notes live in Workers KV, which every copy of the Worker can read.
			// This step has its own namespace, so it never touches step 02's or step 03's data.
			NOTES: bindings.kv({ id: "6e58afe258ed40ef80da075b32472dcc" }),
		},
	},
});
