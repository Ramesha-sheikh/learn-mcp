/**
 * Fetches a client's Client ID Metadata Document (and its other public files).
 *
 * The client_id of an app such as ChatGPT is a URL, for example
 * https://chatgpt.com/oauth/client.json, and our server fetches it. Anyone can
 * type a client_id, so this fetch must never be a way to make our server call
 * something it shouldn't (server-side request forgery). Better Auth's ready-made
 * transport is for Node only, so on Workers we write our own, with these rules:
 *
 * - HTTPS only, with no user name or password in the URL.
 * - No IP addresses and no local names: only public host names. (A Worker's
 *   fetch can't reach private networks anyway; this refuses them early and clearly.)
 * - Redirects (301, 302, 303, 307, 308) are refused, never followed, because a
 *   redirect could point somewhere else. 304 Not Modified is let through: Better
 *   Auth revalidates a cached document with If-None-Match and expects it.
 * - A short time limit, so a slow server can't hold the sign-in up.
 */
const REDIRECTS = new Set([301, 302, 303, 307, 308]);
const TIMEOUT_MS = 5000;

export function isAllowedMetadataUrl(raw: string): boolean {
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		return false;
	}
	if (url.protocol !== "https:") return false;
	if (url.username !== "" || url.password !== "") return false;
	// "localhost." is the same place as "localhost": a trailing dot is part of every
	// full domain name, so drop it before comparing, or the checks below miss it.
	const host = url.hostname.toLowerCase().replace(/\.+$/, "");
	// IPv4 (digits and dots) or IPv6 (in brackets): refuse IP literals.
	if (/^[\d.]+$/.test(host) || host.startsWith("[")) return false;
	if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
		return false;
	}
	// A public name has at least one dot, such as chatgpt.com.
	return host.includes(".");
}

export async function fetchClientMetadata(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
	const url = input instanceof Request ? input.url : String(input);
	if (!isAllowedMetadataUrl(url)) {
		throw new Error("Client metadata URL refused: it must be a public https URL.");
	}
	const response = await fetch(url, {
		...init,
		redirect: "manual",
		signal: init?.signal ?? AbortSignal.timeout(TIMEOUT_MS),
	});
	if (REDIRECTS.has(response.status)) {
		throw new Error(`Client metadata URL refused: it answered with a redirect (${response.status}).`);
	}
	return response;
}
