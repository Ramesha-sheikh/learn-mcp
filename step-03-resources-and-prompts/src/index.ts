import { createMcpHandler } from "agents/mcp/server";
import { createServer } from "./server.ts";

// Created once, when the Worker starts. The handler holds no request data:
// for every request it calls the factory, which builds a fresh server.
//
// The tools that change notes call `listChanged`, which publishes
// notifications/resources/list_changed through the handler's notifier. It only reaches
// clients holding a subscriptions/listen stream open on this same handler, in this same
// copy of the Worker; other clients see the change when their cached list expires (ttlMs).
const mcpHandler = createMcpHandler(
	() => createServer({ listChanged: () => mcpHandler.notify.resourcesChanged() }),
	{ route: "/mcp" },
);

export default {
	async fetch(request, env, ctx): Promise<Response> {
		const { pathname } = new URL(request.url);
		if (pathname === "/mcp") {
			return mcpHandler(request, env, ctx);
		}
		return new Response("Not found. This server's MCP endpoint is /mcp.", { status: 404 });
	},
} satisfies ExportedHandler;
