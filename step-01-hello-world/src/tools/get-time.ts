import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

const GetTimeInput = z.object({
	timezone: z
		.string()
		.trim()
		.min(1)
		.max(64)
		.optional()
		.describe(
			'An IANA time zone name, for example "Asia/Karachi" or "Europe/London". Leave it out to get the time in UTC.',
		),
});

const GetTimeOutput = z.object({
	timezone: z.string().describe("The IANA time zone the time is shown in."),
	iso: z.string().describe("The current moment in ISO 8601 format, in UTC."),
	local: z.string().describe("The current date and time in that time zone, for people to read."),
});

/** Formats now in a time zone, or returns null when the zone name is not a real IANA zone. */
function formatInZone(now: Date, timezone: string): string | null {
	try {
		return new Intl.DateTimeFormat("en-GB", {
			timeZone: timezone,
			dateStyle: "full",
			timeStyle: "long",
		}).format(now);
	} catch {
		// Intl throws a RangeError for an unknown time zone.
		return null;
	}
}

export function registerGetTime(server: McpServer): void {
	server.registerTool(
		"get_time",
		{
			title: "Get the current time",
			description:
				'Return the current date and time, in a given IANA time zone or in UTC. Use it when the user asks what time or date it is, for example "what time is it in Lahore?" (use "Asia/Karachi"). It does not greet anyone.',
			inputSchema: GetTimeInput,
			outputSchema: GetTimeOutput,
			annotations: {
				readOnlyHint: true,
				destructiveHint: false,
				// The answer changes every second, so the same call does not give the same result.
				idempotentHint: false,
				openWorldHint: false,
			},
		},
		async ({ timezone }) => {
			const zone = timezone ?? "UTC";
			const now = new Date();
			const local = formatInZone(now, zone);

			if (local === null) {
				// A clear, recoverable error: the model can correct the zone name and call again.
				return {
					isError: true,
					content: [
						{
							type: "text",
							text: `Unknown time zone "${zone}". Use an IANA name such as "Asia/Karachi", "Europe/London" or "America/New_York".`,
						},
					],
				};
			}

			const output = { timezone: zone, iso: now.toISOString(), local };
			return {
				content: [{ type: "text", text: `It is ${local} (${zone}).` }],
				structuredContent: output,
			};
		},
	);
}
