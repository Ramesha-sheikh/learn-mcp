import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "learn-mcp-step-02",
		// Today's date in UTC when this step was created (a local date ahead of UTC is rejected).
		compatibilityDate: "2026-12-27",
		entrypoint,
		env: {
			// The notes live in Workers KV, which every copy of the Worker can read.
			// This step has its own namespace, so it never touches step 01's or step 03's data.
			NOTES: bindings.kv({ id: "5418b1d90d42418ebfb223fd3fbda9eb" }),
		},
	},
});
