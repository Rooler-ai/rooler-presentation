import type { VoiceAssistantSummary } from "./types";

/** Flat row for the assistant rail. */
export interface AssistantRow {
  id: string;
  name: string;
  provider: string;
  isActive: boolean;
  isGlobal: boolean;
  goal: string;
  variables: readonly string[];
  /**
   * The three legs of the voice pipeline, for the rail's subline. Empty
   * strings when the assistant hasn't pinned one — the rail drops those
   * segments rather than printing a dash per leg.
   */
  transcriber: string;
  model: string;
  voice: string;
}

export function mapApiAssistantToRow(a: VoiceAssistantSummary): AssistantRow {
  return {
    id: a.uuid,
    name: a.name,
    provider: a.provider,
    isActive: a.is_active,
    isGlobal: a.is_global,
    goal: a.goal ?? "",
    variables: a.variables ?? [],
    // The summary row carries no transcriber — that leg is detail-only.
    transcriber: "",
    model: a.model ?? "",
    voice: a.voice_id ?? "",
  };
}

/** `gpt-4.1 · Elliot` — omits legs the assistant hasn't set. */
export function assistantPipelineSummary(row: AssistantRow): string {
  return [row.transcriber, row.model, row.voice].filter(Boolean).join(" · ");
}
