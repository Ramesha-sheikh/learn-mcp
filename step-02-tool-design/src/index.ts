import { createMcpHandler } from "agents/mcp/server";
import { createServer } from "./server.ts";

// Created once, when the Worker starts. The handler holds no request data:
// for every request it calls the factory, which builds a fresh server.
const mcpHandler = createMcpHandler(createServer, { route: "/mcp" });

export default {
	async fetch(request, env, ctx): Promise<Response> {
		const { pathname } = new URL(request.url);
		if (pathname === "/mcp") {
			return mcpHandler(request, env, ctx);
		}
		return new Response("Not found. This server's MCP endpoint is /mcp.", { status: 404 });
	},
} satisfies ExportedHandler;
