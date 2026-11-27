/**
 * Turns what a browser POSTs to `/api/csp-report` into a small, bounded record.
 * Pure (no I/O, no imports) so it is tested as a function; the route handler
 * owns reading the body, the rate limit and the capture.
 *
 * Two wire formats exist and both arrive, depending on the browser:
 *  - `application/csp-report` (the `report-uri` directive):
 *    `{ "csp-report": { "document-uri", "blocked-uri", "effective-directive", … } }`
 *  - `application/reports+json` (the Reporting API):
 *    `[{ "type": "csp-violation", "body": { "documentURL", "blockedURL", "effectiveDirective", … } }]`
 *
 * The body is written by whoever calls the endpoint — it needs no session — so
 * nothing in it is trusted: every field is type-checked, cut to a length, and a
 * URL loses its query and fragment (they can carry tokens).
 */

export interface CspViolation {
  /** `script-src-elem`, `connect-src`, … */
  directive: string;
  /** What was blocked: a URL without query/fragment, or a keyword (`inline`, `eval`, `data:`). */
  blocked: string;
  /** The grouping key for `blocked`: the origin of a URL, otherwise the keyword. */
  blockedTarget: string;
  /** The page, without query/fragment. The caller scrubs ids and credentials out of the path. */
  document: string;
  /** The script or stylesheet that made the request, when the browser names one. */
  source: string | null;
  line: number | null;
  column: number | null;
  /** `report` for a report-only policy, `enforce` for the enforced one. */
  disposition: "report" | "enforce" | null;
}

/** A report body larger than this is not read at all. */
export const CSP_REPORT_MAX_BYTES = 16 * 1024;
/** The Reporting API batches; more than this per request is dropped. */
export const CSP_REPORT_MAX_PER_REQUEST = 20;

const MAX_URL_LENGTH = 300;
const DIRECTIVE = /^[a-z][a-z-]{2,39}$/;
const SCHEME = /^([a-z][a-z0-9+.-]*):/i;

/**
 * Schemes that are never the app: a browser extension injecting a script or a
 * stylesheet into the page, and the browser's own internal pages.
 */
const NOISE_SCHEMES = new Set([
  "chrome-extension",
  "moz-extension",
  "safari-extension",
  "safari-web-extension",
  "ms-browser-extension",
  "webkit-masked-url",
  "chrome",
  "resource",
  "about",
]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

const count = (value: unknown): number | null =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 10_000_000
    ? value
    : null;

const schemeOf = (value: string): string | null => SCHEME.exec(value)?.[1]?.toLowerCase() ?? null;

const isNoise = (value: string): boolean => {
  const scheme = schemeOf(value);
  // Old browsers report the bare word (`about`, `chrome-extension`) with no colon.
  return NOISE_SCHEMES.has(scheme ?? value.toLowerCase());
};

/**
 * A URL without its query and fragment, cut to a length. `data:` / `blob:` URLs
 * keep the scheme only (the rest is content). A keyword passes through lower-cased.
 */
const cleanUrl = (value: string): string => {
  if (!value) return "";
  const scheme = schemeOf(value);
  if (!scheme) {
    return value
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "")
      .slice(0, 40);
  }
  if (!/^(https?|wss?)$/.test(scheme)) return `${scheme}:`;
  return (value.split(/[?#]/)[0] ?? "").slice(0, MAX_URL_LENGTH);
};

const targetOf = (blocked: string): string => {
  const origin = /^[a-z][a-z0-9+.-]*:\/\/[^/]+/i.exec(blocked)?.[0];
  return (origin ?? blocked).toLowerCase().slice(0, 120);
};

/** The fields of both formats, under one set of names. */
const readFields = (body: Record<string, unknown>) => ({
  directive:
    text(body["effective-directive"]) ||
    text(body.effectiveDirective) ||
    // `violated-directive` may be the whole directive (`script-src 'self' …`): the name is its first word.
    (text(body["violated-directive"]).split(/\s+/)[0] ?? ""),
  blocked: text(body["blocked-uri"]) || text(body.blockedURL),
  document: text(body["document-uri"]) || text(body.documentURL),
  source: text(body["source-file"]) || text(body.sourceFile),
  line: count(body["line-number"]) ?? count(body.lineNumber),
  column: count(body["column-number"]) ?? count(body.columnNumber),
  disposition: text(body.disposition),
});

/** One report body → a violation, or `null` when it is malformed or noise. */
export const normalizeCspViolation = (body: unknown): CspViolation | null => {
  if (!isRecord(body)) return null;
  const fields = readFields(body);

  const directive = fields.directive.toLowerCase();
  if (!DIRECTIVE.test(directive)) return null;
  if (isNoise(fields.blocked) || isNoise(fields.source)) return null;

  // An empty blocked value is how some browsers report an inline violation.
  const blocked = cleanUrl(fields.blocked) || "inline";
  const document = cleanUrl(fields.document);
  // A report with no http(s) page is not from a page of ours.
  if (!/^https?:\/\//i.test(document)) return null;

  return {
    directive,
    blocked,
    blockedTarget: targetOf(blocked),
    document,
    source: cleanUrl(fields.source) || null,
    line: fields.line,
    column: fields.column,
    disposition:
      fields.disposition === "report" || fields.disposition === "enforce"
        ? fields.disposition
        : null,
  };
};

/**
 * A parsed request body in either format → the violations worth reporting.
 * Never throws; anything unrecognised yields an empty list.
 */
export const normalizeCspReports = (payload: unknown): CspViolation[] => {
  const bodies: unknown[] = [];
  if (Array.isArray(payload)) {
    // Reporting API: a batch that may also hold other report types (deprecation, intervention).
    for (const report of payload.slice(0, CSP_REPORT_MAX_PER_REQUEST)) {
      if (isRecord(report) && report.type === "csp-violation") bodies.push(report.body);
    }
  } else if (isRecord(payload)) {
    if ("csp-report" in payload) bodies.push(payload["csp-report"]);
    else if (payload.type === "csp-violation") bodies.push(payload.body);
  }
  const violations: CspViolation[] = [];
  for (const body of bodies) {
    const violation = normalizeCspViolation(body);
    if (violation) violations.push(violation);
  }
  return violations;
};

/** The raw request text → violations. Oversized or non-JSON text yields an empty list. */
export const parseCspReportBody = (raw: string): CspViolation[] => {
  if (!raw || raw.length > CSP_REPORT_MAX_BYTES) return [];
  try {
    return normalizeCspReports(JSON.parse(raw) as unknown);
  } catch {
    return [];
  }
};
