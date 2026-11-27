import type { SourceWebhookRead } from "@/entities/hr-pipeline";
import { httpStatusOf } from "@/shared/lib";

/** The backend's defaults, for a response that leaves the optional fields out. */
export const DEFAULT_SIGNATURE_HEADER = "X-Rooler-Signature";
export const DEFAULT_SIGNATURE_SCHEME =
  't=<unix seconds>,v1=<hex HMAC-SHA256(secret, "<t>." + raw body)>';

/**
 * The webhook as the query / mutation caches keep it: never with the plain
 * secret. The backend sends `secret` once (the first read, a rotate); the
 * drawer shows it from its own state and the caches hold `secret_masked` only.
 */
export const withoutSecret = (webhook: SourceWebhookRead): SourceWebhookRead => ({
  ...webhook,
  secret: null,
});

/** The one-time secret of a response, `null` when the response only carries the masked one. */
export const oneTimeSecretOf = (webhook: SourceWebhookRead): string | null => {
  const secret = webhook.secret?.trim();
  return secret ? secret : null;
};

export type SourceWebhookErrorKind = "forbidden" | "unconfigured" | "other";

/**
 * What a failed webhook read means for the drawer: 403 — only someone with
 * `lead:create` may see it; 503 — this environment has no public address for webhooks (not a
 * failure to retry); anything else — the usual error with Retry.
 */
export const sourceWebhookErrorKind = (error: unknown): SourceWebhookErrorKind => {
  const status = httpStatusOf(error);
  if (status === 403) return "forbidden";
  if (status === 503) return "unconfigured";
  return "other";
};

export type ParsedLeadRow = { readonly label: string; readonly value: string };

const text = (value: unknown): string => {
  if (value === null || value === undefined) return "—";
  const s = String(value).trim();
  return s ? s : "—";
};

/**
 * "Send test lead"'s `parsed` (a loose dict — the backend fills `lead_id`,
 * `first_name`, `last_name`, `email`, `phone`, `consent: bool`) as label/value
 * rows. A missing key reads "—"; consent is Yes only for `true`.
 */
export const parsedLeadRows = (
  parsed: Record<string, unknown> | null | undefined,
): ParsedLeadRow[] => {
  const p = parsed ?? {};
  const name = [p.first_name, p.last_name]
    .map((part) => (part === null || part === undefined ? "" : String(part).trim()))
    .filter(Boolean)
    .join(" ");
  return [
    { label: "Lead ID", value: text(p.lead_id) },
    { label: "Name", value: name || "—" },
    { label: "Email", value: text(p.email) },
    { label: "Phone", value: text(p.phone) },
    { label: "Consent", value: p.consent === true ? "Yes" : "No" },
  ];
};
