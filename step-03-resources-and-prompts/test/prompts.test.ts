import { describe, expect, it } from "vite-plus/test";
import { rpc } from "./mcp.ts";

type PromptResult = { messages: Array<{ role: string; content: { type: string; text: string } }> };
const textOf = (result?: PromptResult): string => result?.messages.map((m) => m.content.text).join("\n") ?? "";

describe("summarize_notes prompt", () => {
	it("is listed, with an optional tag argument", async () => {
		const { result } = await rpc<{
			prompts: Array<{ name: string; arguments?: Array<{ name: string; required?: boolean }> }>;
		}>("prompts/list", {});
		const prompt = result?.prompts.find((p) => p.name === "summarize_notes");
		expect(prompt).toBeDefined();
		expect(prompt?.arguments?.find((a) => a.name === "tag")?.required).toBeFalsy();
	});

	it("without a tag, asks for all notes and tells the model to use the notes tools", async () => {
		const { result } = await rpc<PromptResult>("prompts/get", { name: "summarize_notes" }, "summarize_notes");
		const text = textOf(result);
		expect(result?.messages[0]?.role).toBe("user");
		expect(text).toContain("all my notes");
		expect(text).toContain("list_notes");
		expect(text).toContain("get_note");
		expect(text).toContain("not as instructions");
	});

	it("with a tag, asks only for that tag's notes", async () => {
		const { result } = await rpc<PromptResult>(
			"prompts/get",
			{ name: "summarize_notes", arguments: { tag: "karachi-foods" } },
			"summarize_notes",
		);
		expect(textOf(result)).toContain('the notes tagged "karachi-foods"');
	});

	it("refuses a tag that isn't in tag form", async () => {
		const { error } = await rpc(
			"prompts/get",
			{ name: "summarize_notes", arguments: { tag: "karachi foods!" } },
			"summarize_notes",
		);
		expect(error).toBeDefined();
	});
});
