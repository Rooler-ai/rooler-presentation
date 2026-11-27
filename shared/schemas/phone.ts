import { z } from "zod";

/**
 * Best-effort normalization to E.164 (`+<country><subscriber>`), which is what
 * carriers, VAPI, and any BYO trunk expect on the wire. Domain records used to
 * be stored without a country code or with formatting characters — we strip
 * and prefix. Any phone Zod schema in the codebase should pipe through this
 * so the API never receives a raw user string.
 *
 * Rules:
 *   - Already `+…`: strip non-digit characters after `+`, return.
 *   - 10 digits: assume US, prepend `+1`.
 *   - 11 digits starting with `1`: prepend `+`.
 *   - Anything else: return with a `+` prefix (`isE164` will reject and the
 *     schema surfaces the error).
 */
export function toE164(raw: string | null | undefined): string {
  const s = (raw ?? "").trim();
  if (!s) return "";
  if (s.startsWith("+")) {
    const digits = s.slice(1).replace(/\D/g, "");
    return digits ? `+${digits}` : "";
  }
  const digits = s.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return digits ? `+${digits}` : "";
}

/** True when the string matches E.164: `+` then 8–15 digits, no other chars. */
export function isE164(value: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(value);
}

const INVALID_MESSAGE = "Enter a valid phone number";

/**
 * Required phone field. Accepts human-typed formats — `(555) 123-4567`,
 * `5551234567`, `+15551234567` — normalizes to E.164 on parse, and rejects
 * anything that can't be resolved.
 */
export const phoneSchema = z
  .string()
  .trim()
  .min(1, "Phone is required")
  .transform(toE164)
  .refine(isE164, { message: INVALID_MESSAGE });

/**
 * Optional phone field: empty stays empty (maps to `null` / omitted at the
 * mapper layer), anything non-empty must resolve to E.164. Input/output are
 * both `string` (not `string | undefined`) so it composes cleanly with RHF's
 * inferred field type — defaults should be `""`.
 */
export const optionalPhoneSchema = z
  .string()
  .trim()
  .transform(toE164)
  .refine((s) => s === "" || isE164(s), { message: INVALID_MESSAGE });
