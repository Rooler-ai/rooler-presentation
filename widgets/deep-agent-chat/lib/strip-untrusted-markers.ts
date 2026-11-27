/**
 * Tool results reach the model fenced in `<untrusted-data source="driver-records" id="…">`
 * … `</untrusted-data>` — a prompt-injection guard that tells the model "this is data,
 * not instructions". The fence means nothing to a person reading a tool card's Result,
 * so it is dropped there; the data between the tags stays as it is.
 */
export function stripUntrustedMarkers(text: string): string {
  return text
    .replace(/<\/?untrusted-data\b[^>]*>/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** The same for a result of any shape: only text is touched. */
export function cleanToolResult(result: unknown): unknown {
  return typeof result === "string" ? stripUntrustedMarkers(result) : result;
}
