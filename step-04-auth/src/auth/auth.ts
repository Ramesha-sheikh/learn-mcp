import { betterAuth } from "better-auth";
import { jwt, organization } from "better-auth/plugins";
import { mcp } from "@better-auth/mcp";
import { cimd } from "@better-auth/cimd";
import { NOTES_READ, NOTES_WRITE } from "./caller.ts";
import { fetchClientMetadata } from "./client-metadata-fetch.ts";

// The scopes a client can ask for. The OIDC ones identify the person and let the
// app refresh its token; the notes ones say what the app may do with notes.
const SCOPES = ["openid", "profile", "email", "offline_access", NOTES_READ, NOTES_WRITE];

/** The MCP endpoint that tokens are made for (their audience). */
export function mcpResource(env: Env): string {
	return `${env.BETTER_AUTH_URL}/mcp`;
}

/**
 * Builds Better Auth for one request.
 *
 * Why per request: a Worker keeps nothing between requests (book lesson 17.4),
 * and the D1 binding and secrets only exist on `env`, which arrives with each
 * request. Building it is cheap: it holds configuration, not data.
 */
export function createAuth(env: Env) {
	const auth = betterAuth({
		// Where users, sessions, companies and approved apps are stored.
		// Better Auth talks to the D1 binding directly, with no extra adapter.
		database: env.AUTH_DB,
		// Signs session cookies and tokens. Comes from a secret, never from code.
		secret: env.BETTER_AUTH_SECRET,
		// This server's own public address, such as https://learn-mcp-step-04.<you>.workers.dev
		baseURL: env.BETTER_AUTH_URL,
		// Better Auth's own token endpoint is replaced by the OAuth one at /oauth2/token.
		disabledPaths: ["/token"],

		// Sign-in with email and password: the simplest method, with no outside account.
		emailAndPassword: {
			enabled: true,
			minPasswordLength: 10,
		},

		databaseHooks: {
			user: {
				create: {
					// Every user must belong to a company. A brand-new user gets a
					// personal company of their own, and is its admin.
					after: async (user) => {
						await auth.api.createOrganization({
							body: {
								name: `${user.name || "My"} company`,
								slug: `personal-${user.id}`,
								userId: user.id,
							},
						});
					},
				},
			},
			session: {
				create: {
					// A new browser session starts in the user's company, so the
					// company is known when they approve an app.
					before: async (session, ctx) => {
						if (!ctx) return;
						const membership = await ctx.context.adapter.findOne<{ organizationId: string }>({
							model: "member",
							where: [{ field: "userId", value: session.userId }],
						});
						return {
							data: { ...session, activeOrganizationId: membership?.organizationId ?? null },
						};
					},
				},
			},
		},

		plugins: [
			// Companies (tenants), their members and roles. The person who creates
			// a company is its admin; everyone invited later is a member by default.
			organization({ creatorRole: "admin" }),

			// Signs access tokens as JWTs and publishes the public keys (/jwks),
			// so the /mcp endpoint can check a token without calling a database.
			jwt({ disableSettingJwtHeader: true }),

			// The OAuth server for MCP clients such as Claude and ChatGPT.
			mcp({
				// Tokens are made for this MCP endpoint only, and a token made for
				// any other server is refused (its audience would not match).
				resource: mcpResource(env),
				loginPage: "/sign-in",
				consentPage: "/consent",
				scopes: SCOPES,
				// Ask for notes:read and notes:write by default, so the first
				// consent screen covers a normal day of work with notes.
				clientRegistrationDefaultScopes: SCOPES,
				// Older clients that can't use Client ID Metadata Documents can still
				// register themselves. The 2026-07-28 spec deprecates this but allows it.
				allowDynamicClientRegistration: true,
				allowUnauthenticatedClientRegistration: true,
				// The company is saved with the user's approval of the app...
				postLogin: {
					page: "/consent",
					shouldRedirect: () => false,
					consentReferenceId: async ({ session, user }) => {
						const active = session.activeOrganizationId;
						if (typeof active === "string" && active !== "") return active;
						// Right after sign-up the session is created before the personal
						// company, so it has none yet: use the user's membership instead.
						// The user ID is bound as a parameter (?), never pasted into the SQL.
						const membership = await env.AUTH_DB.prepare(
							'SELECT "organizationId" FROM "member" WHERE "userId" = ? ORDER BY "createdAt" LIMIT 1',
						)
							.bind(user.id)
							.first<{ organizationId: string }>();
						if (!membership) {
							throw new Error("This account has no company yet. Sign out and sign in again.");
						}
						return membership.organizationId;
					},
				},
				// ...and written into every access token as org_id, so each request
				// says which company it is for. Tools read it from the verified
				// token, never from a tool argument.
				customAccessTokenClaims: ({ referenceId }) => (referenceId ? { org_id: referenceId } : {}),
			}),

			// Lets Claude and ChatGPT identify themselves with a URL that holds their
			// description (a Client ID Metadata Document), the spec's preferred way.
			cimd({
				fetchClientMetadataResource: fetchClientMetadata,
				metadataProfile: "mcp-2026-07-28",
			}),
		],
	});
	return auth;
}

export type Auth = ReturnType<typeof createAuth>;
