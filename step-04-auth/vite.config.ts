import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [cloudflare()],
	// Always 8787, so the address matches BETTER_AUTH_URL in .dev.vars. Sign-in links
	// and token audiences are built from it, so a different port would break them.
	// strictPort: stop with an error instead of quietly moving to another port.
	server: { port: 8787, strictPort: true },
	fmt: { useTabs: true },
	lint: {
		options: { typeAware: true, typeCheck: true },
	},
});
