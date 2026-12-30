import { env, exports } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vite-plus/test";
import { BASE, claimsOf, connect, newConnectedUser, signUp, type TestUser } from "./auth.ts";
import { actAs, callTool, textOf } from "./mcp.ts";

/**
 * Adds an existing user to a company as a plain member (what accepting an invitation
 * does), makes it their active company, and connects the app for that company.
 */
async function joinAsMember(orgId: string, name: string): Promise<TestUser> {
	const { email, userId, cookie } = await signUp(name);
	await env.AUTH_DB.prepare(
		'INSERT INTO "member" ("id", "organizationId", "userId", "role", "createdAt") VALUES (?, ?, ?, ?, ?)',
	)
		.bind(crypto.randomUUID(), orgId, userId, "member", new Date().toISOString())
		.run();
	const setActive = await exports.default.fetch(`${BASE}/api/auth/organization/set-active`, {
		method: "POST",
		headers: { "Content-Type": "application/json", Origin: BASE, Cookie: cookie },
		body: JSON.stringify({ organizationId: orgId }),
	});
	expect(setActive.status, await setActive.text()).toBe(200);
	const token = await connect(cookie);
	expect(claimsOf(token).org_id).toBe(orgId);
	return { email, userId, orgId, cookie, token };
}

async function saveNote(user: TestUser, title: string): Promise<string> {
	actAs(user);
	const saved = await callTool("create_note", { title, body: `${title}: private text.` });
	const id = (saved.structuredContent as { note: { id: string } }).note.id;
	expect(id).toBeTruthy();
	return id;
}

describe("each user sees only their own notes", () => {
	let aisha: TestUser; // admin of her own company
	let bilal: TestUser; // admin of another company
	let sana: TestUser; // a plain member of Aisha's company

	beforeAll(async () => {
		aisha = await newConnectedUser("Aisha");
		bilal = await newConnectedUser("Bilal");
		sana = await joinAsMember(aisha.orgId, "Sana");
	});

	it("keys every note under the company and the user", async () => {
		const id = await saveNote(aisha, "Key check");
		const stored = await env.NOTES.get(`org:${aisha.orgId}:user:${aisha.userId}:note:${id}`);
		expect(stored).not.toBeNull();
	});

	it("does not let a user in another company read, list or delete the note", async () => {
		const id = await saveNote(aisha, "Karachi Foods prices");

		actAs(bilal);
		const read = await callTool("get_note", { id });
		expect(read.isError).toBe(true);
		expect(textOf(read)).not.toContain("private text");

		const list = await callTool("list_notes", {});
		expect(textOf(list)).not.toContain("Karachi Foods prices");

		const del = await callTool("delete_note", { id });
		expect(del.isError).toBe(true);

		// Still there for its owner.
		actAs(aisha);
		expect((await callTool("get_note", { id })).isError).toBeFalsy();
	});

	it("keeps notes private between two people in the same company too", async () => {
		const id = await saveNote(aisha, "Aisha only");
		actAs(sana);
		expect((await callTool("get_note", { id })).isError).toBe(true);
		expect(textOf(await callTool("list_notes", {}))).not.toContain("Aisha only");
	});
});

describe("list_company_members is for admins only", () => {
	let admin: TestUser;
	let member: TestUser;

	beforeAll(async () => {
		admin = await newConnectedUser("Admin Asma");
		member = await joinAsMember(admin.orgId, "Member Kamran");
	});

	it("refuses a member with a clear 403-style error", async () => {
		actAs(member);
		const result = await callTool("list_company_members", {});
		expect(result.isError).toBe(true);
		expect(textOf(result)).toContain("403");
		expect(textOf(result)).not.toContain(admin.email);
	});

	it("lists the admin's own company, and only it", async () => {
		const outsider = await newConnectedUser("Outsider");
		actAs(admin);
		const result = await callTool("list_company_members", {});
		expect(result.isError).toBeFalsy();
		const { members } = result.structuredContent as { members: Array<{ email: string; role: string }> };
		expect(members.map((m) => [m.email, m.role])).toEqual([
			[admin.email, "admin"],
			[member.email, "member"],
		]);
		expect(members.map((m) => m.email)).not.toContain(outsider.email);
	});

	it("re-checks the role on every call: a promoted member gets in at once", async () => {
		await env.AUTH_DB.prepare('UPDATE "member" SET "role" = ? WHERE "userId" = ? AND "organizationId" = ?')
			.bind("admin", member.userId, admin.orgId)
			.run();
		actAs(member);
		expect((await callTool("list_company_members", {})).isError).toBeFalsy();
		// Demote again, and the very next call is refused, with the same token.
		await env.AUTH_DB.prepare('UPDATE "member" SET "role" = ? WHERE "userId" = ? AND "organizationId" = ?')
			.bind("member", member.userId, admin.orgId)
			.run();
		expect((await callTool("list_company_members", {})).isError).toBe(true);
	});

	it("shuts out a removed member on their next request, though their token has not expired", async () => {
		const leaver = await joinAsMember(admin.orgId, "Leaver");
		await env.AUTH_DB.prepare('DELETE FROM "member" WHERE "userId" = ? AND "organizationId" = ?')
			.bind(leaver.userId, admin.orgId)
			.run();
		const res = await exports.default.fetch(`${BASE}/mcp`, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${leaver.token}`,
				Host: "localhost:8787",
				"Content-Type": "application/json",
				Accept: "application/json, text/event-stream",
				"MCP-Protocol-Version": "2026-07-28",
				"Mcp-Method": "tools/list",
			},
			body: JSON.stringify({
				jsonrpc: "2.0",
				id: 1,
				method: "tools/list",
				params: {
					_meta: {
						"io.modelcontextprotocol/protocolVersion": "2026-07-28",
						"io.modelcontextprotocol/clientInfo": { name: "isolation-test", version: "1.0.0" },
						"io.modelcontextprotocol/clientCapabilities": {},
					},
				},
			}),
		});
		expect(res.status).toBe(403);
	});
});

describe("an app can only do what the user approved (scopes)", () => {
	let readOnly: TestUser;
	let noteId: string;

	beforeAll(async () => {
		const { email, userId, cookie } = await signUp("Read Only Rabia");
		// Connect a full app first and save a note, so there is something to read.
		const full = await connect(cookie);
		const orgId = claimsOf(full).org_id as string;
		noteId = await saveNote({ email, userId, orgId, cookie, token: full }, "Readable note");
		// Then connect a second app that was only allowed to read notes.
		const token = await connect(cookie, "openid notes:read");
		expect(claimsOf(token).scope).toBe("openid notes:read");
		readOnly = { email, userId, orgId, cookie, token };
	});

	it("lets a read-only app list and read notes", async () => {
		actAs(readOnly);
		expect(textOf(await callTool("list_notes", {}))).toContain("Readable note");
		expect((await callTool("get_note", { id: noteId })).isError).toBeFalsy();
	});

	it("refuses a read-only app that tries to save or delete, with a clear 403-style error", async () => {
		actAs(readOnly);
		const saved = await callTool("create_note", { title: "Should not save", body: "No." });
		expect(saved.isError).toBe(true);
		expect(textOf(saved)).toContain("notes:write");
		const deleted = await callTool("delete_note", { id: noteId });
		expect(deleted.isError).toBe(true);
		// The note is still there.
		expect((await callTool("get_note", { id: noteId })).isError).toBeFalsy();
	});
});
