/**
 * Voice-AI backend wraps provider (Vapi/LiveKit) failures in a single string:
 *   `call failed: headers: {…}, status_code: 400, body: {'message': "…", …}`
 *
 * The response headers dump makes the toast unreadable. This helper plucks the
 * provider's own `message` (or `error`) out of the body payload so we surface
 * something actionable — e.g. "Couldn't start call. Free Vapi numbers do not
 * support international calls." — instead of a 500-char dump.
 *
 * Falls back to the original string when the pattern doesn't match.
 */
export function unwrapProviderError(raw: string): string {
  if (!raw || raw.length < 40) return raw;
  if (!raw.includes("body:")) return raw;

  // Python dict repr uses single quotes; JSON uses double. Match either.
  const messageMatch =
    raw.match(/['"]message['"]\s*:\s*"((?:[^"\\]|\\.)*)"/) ??
    raw.match(/['"]message['"]\s*:\s*'((?:[^'\\]|\\.)*)'/);
  if (messageMatch?.[1]) return messageMatch[1];

  const errorMatch =
    raw.match(/['"]error['"]\s*:\s*"((?:[^"\\]|\\.)*)"/) ??
    raw.match(/['"]error['"]\s*:\s*'((?:[^'\\]|\\.)*)'/);
  if (errorMatch?.[1]) return errorMatch[1];

  return raw;
}
