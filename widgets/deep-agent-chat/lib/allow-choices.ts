import type { DeepAllowOptions, DeepAllowScope } from "@/features/deep-agent";

/** Narrowest first: the button order on an approval card. */
const ORDER: DeepAllowScope[] = ["session", "always"];

export const ALLOW_LABEL: Record<DeepAllowScope, string> = {
  session: "Allow for this session",
  always: "Always allow",
};

/**
 * The standing approvals an approval card may offer: those every tool on it may get
 * (`allow_options[tool]`) — one card is one decision. No tools, or a tool the map
 * does not list: none, just Approve / Reject.
 */
export function allowChoices(
  tools: string[],
  options: DeepAllowOptions | undefined,
): DeepAllowScope[] {
  if (tools.length === 0 || !options) return [];
  return ORDER.filter((scope) => tools.every((tool) => options[tool]?.includes(scope)));
}
