import type { ExternalToolCallRead } from "@/shared/api/generated/models";

import { prettifyKey } from "./settings";

/** Spec §3.4 "From": `client_name`, else a guess from `client_id`, else "Other app". */
export function externalCallClient(call: Pick<ExternalToolCallRead, "client_id" | "client_name">): {
  label: string;
  /** The raw `client_id`, shown as a tooltip only for "Other app". */
  title?: string;
} {
  const name = call.client_name?.trim();
  if (name) return { label: name };
  const id = call.client_id.toLowerCase();
  if (id.includes("claude")) return { label: "Claude" };
  if (id.includes("openai") || id.includes("chatgpt")) return { label: "ChatGPT" };
  return { label: "Other app", title: call.client_id };
}

/** `update_load` → "Update load". */
export const externalToolLabel = (tool: string): string => prettifyKey(tool);

export type ExternalCallOutcome = "ok" | "refused" | "blocked" | "error";

export type BadgeTone = "neutral" | "blue" | "amber" | "green" | "red";

/** Spec §3.4 outcome badges with their tooltip meaning. */
export const EXTERNAL_CALL_OUTCOMES: Readonly<
  Record<ExternalCallOutcome, { label: string; tone: BadgeTone; meaning: string }>
> = {
  ok: { label: "Done", tone: "green", meaning: "The action ran." },
  refused: {
    label: "Refused",
    tone: "neutral",
    meaning: "Not allowed (permission, area switched off, read-only, bad input).",
  },
  blocked: {
    label: "Blocked",
    tone: "amber",
    meaning: "A sensitive action blocked by your settings or the rate limit.",
  },
  error: {
    label: "Error",
    tone: "red",
    meaning: "Something failed on Rooler's side; it has been reported.",
  },
};

/** The outcome's badge; an unknown value from the backend shows as itself, neutral. */
export function externalCallOutcome(outcome: string): {
  label: string;
  tone: BadgeTone;
  meaning?: string;
} {
  return (
    EXTERNAL_CALL_OUTCOMES[outcome as ExternalCallOutcome] ?? {
      label: prettifyKey(outcome),
      tone: "neutral",
    }
  );
}

/** Type badge: "Sensitive" (amber) when `risky`, else "Change" (blue) for a write, else "Read". */
export function externalCallType(call: Pick<ExternalToolCallRead, "kind" | "risky">): {
  label: "Read" | "Change" | "Sensitive";
  tone: BadgeTone;
} {
  if (call.risky) return { label: "Sensitive", tone: "amber" };
  if (call.kind === "write") return { label: "Change", tone: "blue" };
  return { label: "Read", tone: "neutral" };
}

/** `via` for the drawer: "Listed tool" for `direct`, "Found by search" for `rooler_read` / `rooler_write`. */
export function externalCallVia(via: string): string {
  if (via === "direct") return "Listed tool";
  if (via === "rooler_read" || via === "rooler_write") return "Found by search";
  return prettifyKey(via);
}

/** `842` → "0.8 s", `1234` → "1.2 s", `61000` → "61 s"; `null` → "—". */
export function formatCallDuration(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return "—";
  const seconds = ms / 1000;
  return seconds >= 10 ? `${Math.round(seconds)} s` : `${seconds.toFixed(1)} s`;
}

/**
 * The drawer's Arguments: one row per top-level key, a scalar as text, anything
 * nested as pretty JSON. Always plain text — never rendered as HTML.
 */
export function externalCallArgumentRows(
  args: ExternalToolCallRead["arguments"],
): { key: string; value: string; nested: boolean }[] {
  if (!args || typeof args !== "object") return [];
  return Object.entries(args).map(([key, value]) => {
    if (value === null || value === undefined) return { key, value: "—", nested: false };
    if (typeof value === "object") {
      return { key, value: JSON.stringify(value, null, 2), nested: true };
    }
    return { key, value: String(value), nested: false };
  });
}
