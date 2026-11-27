import { z } from "zod";

import {
  MailSecurityAdvisoryCreateAttackVector,
  MailSecurityAdvisoryCreateSeverity,
  type MailSecurityAdvisoryCreate,
  type MailSecurityAdvisoryExample,
  type MailSecurityAdvisoryRead,
  type MailSecurityAdvisoryUpdate,
} from "@/shared/api/generated/models";

/**
 * The org advisory form (Cyber defense › Advisories, `mail_security:manage`):
 * schema, read → form values, form → create / patch body. Pure — tested by path.
 * The generated create body has `attack_vector` / `severity` optional; the form
 * requires both (spec §6).
 */

export const ADVISORY_ATTACK_VECTORS = Object.values(MailSecurityAdvisoryCreateAttackVector);
export const ADVISORY_SEVERITIES = Object.values(MailSecurityAdvisoryCreateSeverity);

/** `example.links` / `example.reasons` hold at most this many entries. */
export const ADVISORY_EXAMPLE_LIST_MAX = 20;

const optionalText = (max?: number) =>
  max ? z.string().trim().max(max, `Up to ${max} characters`) : z.string().trim();

export const advisoryFormSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200, "Up to 200 characters"),
  summary: z.string().trim().min(1, "Summary is required").max(1000, "Up to 1000 characters"),
  body_html: z.string(),
  attack_vector: z.enum(ADVISORY_ATTACK_VECTORS, { error: "Pick an attack vector" }),
  severity: z.enum(ADVISORY_SEVERITIES, { error: "Pick a severity" }),
  slug: optionalText(),
  example_subject: optionalText(),
  example_sender_name: optionalText(),
  example_sender_domain: optionalText(),
  example_links: z
    .array(z.string())
    .max(ADVISORY_EXAMPLE_LIST_MAX, `Up to ${ADVISORY_EXAMPLE_LIST_MAX} links`),
  example_reasons: z
    .array(z.string())
    .max(ADVISORY_EXAMPLE_LIST_MAX, `Up to ${ADVISORY_EXAMPLE_LIST_MAX} reasons`),
});

/** Values after validation (both enums picked). */
export type AdvisoryFormValues = z.infer<typeof advisoryFormSchema>;

/** What the form holds before validation: the two picks may still be empty. */
export type AdvisoryFormDraft = Omit<AdvisoryFormValues, "attack_vector" | "severity"> & {
  attack_vector: AdvisoryFormValues["attack_vector"] | "";
  severity: AdvisoryFormValues["severity"] | "";
};

const isOneOf = <T extends string>(
  list: readonly T[],
  value: string | null | undefined,
): value is T => typeof value === "string" && (list as readonly string[]).includes(value);

/** An advisory (or nothing, for "New advisory") as form values. */
export function advisoryToFormValues(advisory: MailSecurityAdvisoryRead | null): AdvisoryFormDraft {
  const example = advisory?.example ?? null;
  return {
    title: advisory?.title ?? "",
    summary: advisory?.summary ?? "",
    body_html: advisory?.body_html ?? "",
    attack_vector: isOneOf(ADVISORY_ATTACK_VECTORS, advisory?.attack_vector)
      ? advisory.attack_vector
      : "",
    severity: isOneOf(ADVISORY_SEVERITIES, advisory?.severity) ? advisory.severity : "",
    slug: advisory?.slug ?? "",
    example_subject: example?.subject ?? "",
    example_sender_name: example?.sender_name ?? "",
    example_sender_domain: example?.sender_domain ?? "",
    example_links: example?.links ?? [],
    example_reasons: example?.reasons ?? [],
  };
}

/**
 * The rich-text editor's HTML, or `null` when it holds no text — an emptied
 * Lexical editor still emits `<p …><br></p>`. Images count as content.
 */
export function normalizeAdvisoryBodyHtml(html: string | null | undefined): string | null {
  if (!html) return null;
  if (/<img\b/i.test(html)) return html.trim();
  const text = html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;|&#160;/gi, " ")
    .trim();
  return text ? html.trim() : null;
}

const trimList = (values: readonly string[]): string[] =>
  values.map((value) => value.trim()).filter(Boolean);

/** The `example` block, or `null` when every part of it is empty. */
export function advisoryExampleFromForm(
  values: AdvisoryFormValues,
): MailSecurityAdvisoryExample | null {
  const example: MailSecurityAdvisoryExample = {
    subject: values.example_subject.trim() || null,
    sender_name: values.example_sender_name.trim() || null,
    sender_domain: values.example_sender_domain.trim() || null,
    links: trimList(values.example_links),
    reasons: trimList(values.example_reasons),
  };
  const empty =
    !example.subject &&
    !example.sender_name &&
    !example.sender_domain &&
    example.links!.length === 0 &&
    example.reasons!.length === 0;
  return empty ? null : example;
}

/** `POST /mail-security/advisories/manage` body. A blank slug is left to the backend. */
export function advisoryFormToCreate(values: AdvisoryFormValues): MailSecurityAdvisoryCreate {
  const slug = values.slug.trim();
  return {
    title: values.title.trim(),
    summary: values.summary.trim(),
    body_html: normalizeAdvisoryBodyHtml(values.body_html),
    attack_vector: values.attack_vector,
    severity: values.severity,
    example: advisoryExampleFromForm(values),
    ...(slug ? { slug } : {}),
  };
}

/**
 * `PATCH /mail-security/advisories/manage/{uuid}` body. A blank slug is not
 * sent (it keeps the current one); an emptied example is sent as `null`.
 */
export function advisoryFormToUpdate(values: AdvisoryFormValues): MailSecurityAdvisoryUpdate {
  return advisoryFormToCreate(values);
}

/** Publish is offered for a draft or a withdrawn advisory, Withdraw for a published one. */
export const canPublishAdvisory = (status: string | null | undefined) =>
  status === "draft" || status === "withdrawn";
export const canWithdrawAdvisory = (status: string | null | undefined) => status === "published";
