import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "learn-mcp-step-03",
		// Today's date in UTC when this step was created (a local date ahead of UTC is rejected).
		compatibilityDate: "2026-12-28",
		entrypoint,
		env: {
			// The notes live in Workers KV, which every copy of the Worker can read.
			// This step has its own namespace, so it never touches step 02's or step 04's data.
			NOTES: bindings.kv({ id: "fc8710feb0f549a1910794e54fa9a581" }),
		},
	},
});
