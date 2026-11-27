import {
  assistantFormValuesToUpdate,
  assistantValuesFromEcho,
  type AssistantFormValues,
} from "./assistant-form-schema";
import type { ProviderCapabilities } from "@/entities/voice-assistant";

import type { VoiceAssistantRead } from "./types";

/**
 * Fields whose submitted value the server's echo did not keep. Both sides go
 * through the same payload mapper, so string trimming, CSV spacing and JSON
 * indentation can't produce a false mismatch — only a real divergence can.
 *
 * A field the user left EMPTY is never flagged: the backend fills provider
 * defaults there (a voice's model, its tuning options) and the PATCH merges
 * into the stored block rather than replacing it, so an empty send coming
 * back populated is the server helping, not dropping.
 */
export function droppedOnPublish(
  sent: AssistantFormValues,
  echoed: VoiceAssistantRead,
  /** Fields the platform can't store aren't "dropped" — they were never sent. */
  capabilities?: ProviderCapabilities,
): (keyof AssistantFormValues)[] {
  const wanted = assistantFormValuesToUpdate(sent, capabilities) as Record<string, unknown>;
  const stored = assistantFormValuesToUpdate(
    assistantValuesFromEcho(echoed),
    capabilities,
  ) as Record<string, unknown>;
  return (Object.keys(wanted) as (keyof AssistantFormValues)[]).filter((key) => {
    // `provider` is create-only on the wire; the echo carries it top-level.
    if (key === "provider") return false;
    const sentValue = wanted[key];
    if (sentValue === null || sentValue === undefined) return false;
    if (SPREAD_JSON_FIELDS.has(key)) return !isSubsetOf(sentValue, stored[key]);
    return JSON.stringify(sentValue) !== JSON.stringify(stored[key] ?? null);
  });
}

/**
 * Pass-through JSON the backend SPREADS into the provider block and merges
 * with what is already stored, so the echo legitimately carries more keys
 * than were sent. Kept = every sent key came back with the same value.
 */
const SPREAD_JSON_FIELDS = new Set<string>([
  "voice_options",
  "transcriber_options",
  "provider_config",
]);

function isSubsetOf(sent: unknown, stored: unknown): boolean {
  if (typeof sent !== "object" || sent === null) return false;
  const target =
    typeof stored === "object" && stored !== null ? (stored as Record<string, unknown>) : {};
  return Object.entries(sent as Record<string, unknown>).every(
    ([k, v]) => JSON.stringify(v) === JSON.stringify(target[k]),
  );
}
