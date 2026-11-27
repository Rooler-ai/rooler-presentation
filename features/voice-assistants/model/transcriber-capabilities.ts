/**
 * Which transcriber providers accept which optional keys — lifted from Vapi's
 * OpenAPI (`DeepgramTranscriber`, `GladiaTranscriber`, …). Vapi validates the
 * `transcriber` block per provider and rejects the whole call with
 * `assistant.transcriber.property <key> should not exist` when a key from
 * another provider's schema is present — so every writer of that block (the
 * publish mapping, the browser test call, the drawer's provider switch) has to
 * agree on this table rather than each remembering it.
 *
 * Providers not listed for a key do not take it. Keys not listed here
 * (`provider`, `model`/`version`, `language`, `fallbackPlan`) are universal.
 */
export type TranscriberOptionalField =
  | "endpointing"
  | "smartFormat"
  | "numerals"
  | "confidenceThreshold"
  | "keywords";

const TRANSCRIBER_FIELD_PROVIDERS: Record<TranscriberOptionalField, readonly string[]> = {
  endpointing: ["deepgram", "gladia"],
  smartFormat: ["deepgram"],
  numerals: ["deepgram"],
  confidenceThreshold: ["deepgram", "gladia", "assembly-ai", "11labs"],
  keywords: ["deepgram", "vapi"],
};

/** Does this transcriber provider accept the key? Unknown / empty provider → no. */
export function transcriberSupports(
  provider: string | null | undefined,
  field: TranscriberOptionalField,
): boolean {
  return Boolean(provider) && TRANSCRIBER_FIELD_PROVIDERS[field].includes(provider as string);
}
