/**
 * `X-Compliance-Warnings` — what a dispatch endpoint (POST /loads, POST /trips,
 * PUT /trips/{uuid}/crew | assign, POST /trips/{uuid}/split, POST
 * /drivers/pair) would have refused had the company turned blocking on
 * (docs/guides/safety/handoff/05-compliance.md). The assignment went through;
 * the header is a compact JSON array, absent when there is nothing to say.
 *
 * The axios interceptor (`shared/api/client.ts`) parses it into a WeakMap
 * keyed by the response body, so a mutation's `onSuccess(data)` can read it
 * without the generated client returning headers: `complianceWarningsOf(data)`
 * — or straight `showComplianceWarnings(data)` from `@/shared/ui`.
 */

export const COMPLIANCE_WARNINGS_HEADER = "x-compliance-warnings";

export type ComplianceWarningSubject = "driver" | "truck" | "trailer";

export type ComplianceReason = {
  rule_key: string;
  title: string;
  item_uuid: string | null;
};

export type ComplianceWarning = {
  subject: ComplianceWarningSubject | string;
  /** Driver full name or unit label ("Truck 226"). */
  label: string;
  reasons: ComplianceReason[];
  message: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const toReason = (value: unknown): ComplianceReason | null => {
  if (!isRecord(value) || typeof value.title !== "string" || !value.title.trim()) return null;
  return {
    rule_key: typeof value.rule_key === "string" ? value.rule_key : "",
    title: value.title,
    item_uuid: typeof value.item_uuid === "string" ? value.item_uuid : null,
  };
};

/** The titles of a `reasons` array (409 `detail.reasons` or a warning's), malformed entries dropped. */
export const complianceReasonTitles = (reasons: unknown): string[] =>
  Array.isArray(reasons)
    ? reasons.map(toReason).flatMap((reason) => (reason ? [reason.title] : []))
    : [];

/**
 * Parse the header value. Never throws: a missing, empty or malformed header
 * is no warnings (the board still lists them).
 */
export const parseComplianceWarnings = (raw: unknown): ComplianceWarning[] => {
  if (typeof raw !== "string" || !raw.trim()) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.flatMap((entry): ComplianceWarning[] => {
    if (!isRecord(entry)) return [];
    const reasons = Array.isArray(entry.reasons)
      ? entry.reasons.map(toReason).filter((r): r is ComplianceReason => r !== null)
      : [];
    const label = typeof entry.label === "string" && entry.label.trim() ? entry.label : "";
    const message = typeof entry.message === "string" ? entry.message : "";
    if (!label && !message && reasons.length === 0) return [];
    return [
      {
        subject: typeof entry.subject === "string" ? entry.subject : "driver",
        label: label || fallbackLabel(entry.subject),
        reasons,
        message,
      },
    ];
  });
};

const fallbackLabel = (subject: unknown): string =>
  subject === "truck" ? "Truck" : subject === "trailer" ? "Trailer" : "This driver";

/** One line per subject: "Marcus Reed: CDL expired Oct 19; Medical card expired". */
export const complianceWarningLine = (warning: ComplianceWarning): string => {
  const titles = warning.reasons.map((reason) => reason.title);
  if (titles.length === 0) return warning.message || warning.label;
  return `${warning.label}: ${titles.join("; ")}`;
};

/**
 * A 409 `detail.message` with the `detail.reasons` it doesn't already name
 * appended — the backend's sentence normally lists them, so usually unchanged.
 */
export const withComplianceReasons = (message: string, reasons: unknown): string => {
  const missing = complianceReasonTitles(reasons).filter((title) => !message.includes(title));
  if (missing.length === 0) return message;
  return message.trim() ? `${message.trim()} (${missing.join("; ")})` : missing.join("; ");
};

// ── Response capture (interceptor → onSuccess) ───────────────────────────────

const captured = new WeakMap<object, ComplianceWarning[]>();

type HeaderBag = { get?: (name: string) => unknown } | Record<string, unknown> | undefined | null;

const readHeader = (headers: HeaderBag, name: string): unknown => {
  if (!headers) return undefined;
  if (typeof (headers as { get?: unknown }).get === "function") {
    const value = (headers as { get: (n: string) => unknown }).get(name);
    if (value !== undefined && value !== null) return value;
  }
  const record = headers as Record<string, unknown>;
  const key = Object.keys(record).find((k) => k.toLowerCase() === name);
  return key ? record[key] : undefined;
};

/** Interceptor side: remember the response's warnings against its body (objects only). */
export const captureComplianceWarnings = (response: { data: unknown; headers?: unknown }): void => {
  const raw = readHeader(response.headers as HeaderBag, COMPLIANCE_WARNINGS_HEADER);
  if (raw === undefined) return;
  const warnings = parseComplianceWarnings(raw);
  if (warnings.length > 0 && typeof response.data === "object" && response.data !== null) {
    captured.set(response.data, warnings);
  }
};

/** The warnings the response this body came with carried; `[]` when none. */
export const complianceWarningsOf = (data: unknown): ComplianceWarning[] =>
  typeof data === "object" && data !== null ? (captured.get(data) ?? []) : [];
