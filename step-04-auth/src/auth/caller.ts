import type { AuthInfo } from "@modelcontextprotocol/server";

// What an app may do with notes, as the user approved on the consent page.
export const NOTES_READ = "notes:read";
export const NOTES_WRITE = "notes:write";

/** A company role. "admin" made the company (or was promoted); everyone else is "member". */
export type Role = "admin" | "member";

/**
 * Who is calling, worked out once per request. Tools read it from here and never
 * from their own input, so no tool can be told to act as another user or company.
 */
export type Caller = {
	/** The signed-in user, from the token's `sub` claim. */
	userId: string;
	/** Their company, from the token's `org_id` claim (chosen when they connected the app). */
	orgId: string;
	/** Their role in that company, read from the database on every request, never from the token. */
	role: Role;
	/** The scopes the user approved for this app, such as notes:read. */
	scopes: string[];
};

/** Why a token, valid in itself, still can't be used: the user is no longer in the company. */
export class NotAMemberError extends Error {}

/**
 * Turns verified token claims into a Caller. The token's signature, issuer, audience
 * and expiry are already checked by requireMcpAuth; this reads who it names.
 *
 * The role is looked up in D1 each time, so removing someone or changing their role
 * takes effect on their very next request, not when their token expires.
 */
export async function resolveCaller(db: D1Database, claims: Record<string, unknown>): Promise<Caller> {
	const userId = claims.sub;
	const orgId = claims.org_id;
	if (typeof userId !== "string" || userId === "" || typeof orgId !== "string" || orgId === "") {
		throw new NotAMemberError("The token names no user or company.");
	}
	// Both IDs are bound as parameters (?), never pasted into the SQL.
	const row = await db
		.prepare('SELECT "role" FROM "member" WHERE "userId" = ? AND "organizationId" = ? LIMIT 1')
		.bind(userId, orgId)
		.first<{ role: string }>();
	if (row === null) throw new NotAMemberError("This user is not a member of the company in the token.");
	const scopes = typeof claims.scope === "string" ? claims.scope.split(" ").filter(Boolean) : [];
	// Better Auth stores a comma-separated list when a member has several roles.
	const role: Role = row.role.split(",").includes("admin") ? "admin" : "member";
	return { userId, orgId, role, scopes };
}

/** Whether the user approved this scope for the app making the call. */
export function hasScope(caller: Caller, scope: string): boolean {
	return caller.scopes.includes(scope);
}

/** Packs the Caller into the AuthInfo the MCP handler passes to the server factory. */
export function toAuthInfo(token: string, claims: Record<string, unknown>, caller: Caller): AuthInfo {
	return {
		token,
		clientId: typeof claims.azp === "string" ? claims.azp : typeof claims.client_id === "string" ? claims.client_id : "",
		scopes: caller.scopes,
		expiresAt: typeof claims.exp === "number" ? claims.exp : undefined,
		extra: { caller },
	};
}

/** Reads the Caller back out in the server factory. Throws if /mcp was reached without one. */
export function callerFrom(authInfo: AuthInfo | undefined): Caller {
	const caller = authInfo?.extra?.caller as Caller | undefined;
	if (caller === undefined) throw new Error("No verified caller: /mcp must be reached through requireMcpAuth.");
	return caller;
}
