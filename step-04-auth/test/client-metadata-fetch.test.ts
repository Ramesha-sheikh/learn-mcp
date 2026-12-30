import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { fetchClientMetadata, isAllowedMetadataUrl } from "../src/auth/client-metadata-fetch.ts";

const DOC_URL = "https://client.example.com/oauth/client.json";

/** Makes the next fetch answer with this status, and records how it was called. */
function answerWith(status: number, headers: Record<string, string> = {}) {
	const body = status === 200 ? JSON.stringify({ client_id: DOC_URL }) : null;
	return vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(body, { status, headers }));
}

afterEach(() => vi.restoreAllMocks());

describe("the CIMD fetcher refuses redirects", () => {
	// A redirect could send our server from a public address to a private one.
	for (const status of [301, 302, 303, 307, 308]) {
		it(`refuses ${status}, and never follows it`, async () => {
			const spy = answerWith(status, { Location: "https://169.254.169.254/latest/meta-data" });
			await expect(fetchClientMetadata(DOC_URL)).rejects.toThrow(`redirect (${status})`);
			// Called once, with redirect: "manual", so the runtime didn't follow it either.
			expect(spy).toHaveBeenCalledTimes(1);
			expect(spy.mock.calls[0]?.[1]?.redirect).toBe("manual");
		});
	}

	it("lets 304 Not Modified through, for Better Auth's If-None-Match revalidation", async () => {
		answerWith(304, { ETag: '"v1"' });
		const res = await fetchClientMetadata(DOC_URL, { headers: { "If-None-Match": '"v1"' } });
		expect(res.status).toBe(304);
	});

	it("returns a normal 200 document", async () => {
		answerWith(200, { "Content-Type": "application/json" });
		const res = await fetchClientMetadata(DOC_URL);
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ client_id: DOC_URL });
	});
});

describe("the CIMD fetcher only calls public https addresses", () => {
	it.each([
		["https://chatgpt.com/oauth/client.json", true],
		["https://claude.ai/oauth/mcp-oauth-client", true],
		["http://chatgpt.com/oauth/client.json", false], // not https
		["https://user:pass@chatgpt.com/client.json", false], // credentials in the URL
		["https://127.0.0.1/client.json", false], // IPv4 literal
		["https://0x7f000001/client.json", false], // the same address written in hex
		["https://[::1]/client.json", false], // IPv6 literal
		["https://localhost/client.json", false],
		["https://localhost./client.json", false], // trailing dot: still localhost
		["https://app.localhost/client.json", false],
		["https://printer.local/client.json", false],
		["https://metadata.internal/client.json", false],
		["https://intranet/client.json", false], // no dot: not a public name
		["not a url", false],
	])("%s → %s", (url, allowed) => {
		expect(isAllowedMetadataUrl(url)).toBe(allowed);
	});

	it("refuses a private address before any request is made", async () => {
		const spy = answerWith(200);
		await expect(fetchClientMetadata("https://localhost/client.json")).rejects.toThrow("public https URL");
		expect(spy).not.toHaveBeenCalled();
	});
});
