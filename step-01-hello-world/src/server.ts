import { McpServer } from "@modelcontextprotocol/server";
import { registerGetTime } from "./tools/get-time.ts";
import { registerGreet } from "./tools/greet.ts";

/**
 * The factory: builds a brand-new MCP server, with its tools, for one request.
 * Nothing here is shared between requests, so one user's call can never see another's.
 */
export function createServer(): McpServer {
	const server = new McpServer({ name: "learn-mcp-step-01", version: "0.1.0" });
	registerGreet(server);
	registerGetTime(server);
	return server;
}
