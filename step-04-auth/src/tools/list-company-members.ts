import { env } from "cloudflare:workers";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Caller } from "../auth/caller.ts";
import { toolError } from "./errors.ts";

const ListMembersInput = z.object({
	limit: z
		.number()
		.int()
		.min(1)
		.max(100)
		.default(50)
		.describe("How many members to return, from 1 to 100. Defaults to 50."),
});

const Member = z.object({
	name: z.string().describe("The member's name."),
	email: z.string().describe("The member's sign-in email."),
	role: z.enum(["admin", "member"]).describe("admin can manage the company; member cannot."),
	joinedAt: z.string().describe("When they joined the company, in ISO 8601 format (UTC)."),
});

const ListMembersOutput = z.object({
	members: z.array(Member).describe("The people in your company, admins first, then by name."),
	count: z.number().int().describe("How many members are in this result."),
	truncated: z.boolean().describe("True when the company has more members than limit."),
});

export function registerListCompanyMembers(server: McpServer, caller: Caller): void {
	server.registerTool(
		"list_company_members",
		{
			title: "List my company's members",
			description:
				"List the people in the signed-in user's company: name, email, role (admin or member) and when they joined. Only company admins may use it; for anyone else it returns a permission error, and there is nothing to retry. It always lists the company the user chose when they connected this app, and cannot list any other company.",
			inputSchema: ListMembersInput,
			outputSchema: ListMembersOutput,
			annotations: {
				readOnlyHint: true,
				destructiveHint: false,
				idempotentHint: true,
				openWorldHint: false,
			},
		},
		async ({ limit }) => {
			// The role was read from the database for this very request (src/auth/caller.ts),
			// so a member who was demoted a moment ago is already refused.
			if (caller.role !== "admin") {
				return toolError(
					"Forbidden (403): only company admins can list the company's members, and your role is member. Ask an admin of your company if you need this list. Retrying will not help.",
				);
			}
			// The company comes from the verified token (caller.orgId), never from tool input.
			// One extra row tells us whether there are more than `limit`.
			const { results } = await env.AUTH_DB.prepare(
				`SELECT u."name" AS name, u."email" AS email, m."role" AS role, m."createdAt" AS joinedAt
				 FROM "member" m JOIN "user" u ON u."id" = m."userId"
				 WHERE m."organizationId" = ?
				 ORDER BY CASE WHEN m."role" LIKE '%admin%' THEN 0 ELSE 1 END, u."name"
				 LIMIT ?`,
			)
				.bind(caller.orgId, limit + 1)
				.all<{ name: string; email: string; role: string; joinedAt: string | number }>();
			const rows = results.slice(0, limit);
			const members = rows.map((r) => ({
				name: r.name,
				email: r.email,
				role: r.role.split(",").includes("admin") ? ("admin" as const) : ("member" as const),
				// D1 may hand back a date as text or as a number of milliseconds.
				joinedAt: new Date(r.joinedAt).toISOString(),
			}));
			const output = { members, count: members.length, truncated: results.length > limit };
			const lines = members.map((m) => `- ${m.name} <${m.email}>, ${m.role}, joined ${m.joinedAt}`);
			const text = `${members.length} member(s)${output.truncated ? " (more exist: raise limit)" : ""}:\n${lines.join("\n")}`;
			return { content: [{ type: "text", text }], structuredContent: output };
		},
	);
}
