import { exports } from "cloudflare:workers";
import { expect, it } from "vite-plus/test";

it("answers 404 outside /mcp, so only the MCP endpoint is served", async () => {
	const response = await exports.default.fetch("https://example.com/");
	expect(response.status).toBe(404);
	expect(await response.text()).toContain("/mcp");
});
