import type {
  ConsentTemplatePublish,
  ConsentTemplateRead,
  FormDefinitionRead,
  FormField,
  FormPage,
} from "@/shared/api/generated/models";
import type { ConsentTemplateFormValues } from "@/shared/schemas";

import { readSettingsSaveFailure, responseOf } from "./server-errors";

// ── consent forms ───────────────────────────────────────────────────────────────

/** The PSP disclosure is FMCSA's form, used word for word — the backend refuses edits. */
export const LOCKED_CONSENT_DOC_KEYS: ReadonlySet<string> = new Set(["psp"]);

export const isConsentEditable = (template: Pick<ConsentTemplateRead, "doc_key">): boolean =>
  !LOCKED_CONSENT_DOC_KEYS.has(template.doc_key);

/** Packet order (`sort_order`, then title). */
export const sortConsentTemplates = (
  templates: readonly ConsentTemplateRead[] | null | undefined,
): ConsentTemplateRead[] =>
  [...(templates ?? [])].sort(
    (a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title),
  );

/** Plain-text body → paragraphs (split by a blank line, as the public page does). */
export const consentParagraphs = (body: string): string[] =>
  body
    .split(/\r?\n\s*\r?\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

export const consentTemplateToForm = (
  template: ConsentTemplateRead,
): ConsentTemplateFormValues => ({
  title: template.title,
  body: template.body,
  ack_label: template.ack_label ?? "",
});

/**
 * The checkbox line a consent document falls back to when its own is cleared (the
 * backend's generic acknowledgement).
 */
export const DEFAULT_CONSENT_ACK_LABEL = "I have read and agree to the above";

/**
 * Publish body. `ack_label` goes out only when it changed — left out, the backend keeps
 * the current one; an emptied field sends `""`, which clears it back to the default.
 * Flags stay the backend's.
 */
export const consentFormToPublish = (
  values: ConsentTemplateFormValues,
  template: Pick<ConsentTemplateRead, "ack_label">,
): ConsentTemplatePublish => {
  const body: ConsentTemplatePublish = { title: values.title.trim(), body: values.body };
  const next = values.ack_label.trim();
  if (next !== (template.ack_label ?? "").trim()) body.ack_label = next;
  return body;
};

/** Whether the editor holds anything different from the published version. */
export const isConsentFormChanged = (
  values: ConsentTemplateFormValues,
  template: ConsentTemplateRead,
): boolean => {
  const before = consentTemplateToForm(template);
  return (
    values.title.trim() !== before.title.trim() ||
    values.body !== before.body ||
    values.ack_label.trim() !== before.ack_label.trim()
  );
};

/**
 * A Publish refusal the editor shows on its root line: the 422's message (plain-string
 * `detail` — "The PSP disclosure is FMCSA's form…" — or the structured one). `null` → toast.
 */
export const readPublishRefusal = (error: unknown): string | null => {
  const failure = readSettingsSaveFailure(error);
  if (failure?.kind === "validation") return failure.message;
  const response = responseOf(error);
  const detail = (response?.data as { detail?: unknown } | undefined)?.detail;
  return response?.status === 422 && typeof detail === "string" && detail.trim()
    ? detail.trim()
    : null;
};

// ── application form ────────────────────────────────────────────────────────────

/** Static items of the definition that are not answers (backend `_NON_INPUT`). */
const NON_ANSWER_TYPES: ReadonlySet<string> = new Set(["group", "add", "note"]);

const FIELD_TYPE_LABELS: Record<string, string> = {
  text: "Text",
  textarea: "Long text",
  date: "Date",
  month: "Month",
  number: "Number",
  state: "State",
  zip: "ZIP code",
  tel: "Phone",
  email: "Email",
  ssn: "SSN",
  license_number: "License number",
  choice: "Pick one",
  chips: "Pick several",
  yesno: "Yes / no",
  file: "File upload",
  group: "Repeating list",
};

export const fieldTypeLabel = (type: string): string =>
  FIELD_TYPE_LABELS[type] ?? type.replace(/_/g, " ");

/** The fields a page asks for — repeat-group "Add" buttons and notes left out. */
export const previewFields = (page: Pick<FormPage, "fields">): FormField[] =>
  page.fields.filter((field) => field.type === "group" || !NON_ANSWER_TYPES.has(field.type));

/** "12 fields · 8 required" for a page header. */
export const pageFieldSummary = (page: Pick<FormPage, "fields">): string => {
  const fields = previewFields(page).filter((field) => field.type !== "group");
  const required = fields.filter((field) => field.required).length;
  const count = `${fields.length} ${fields.length === 1 ? "field" : "fields"}`;
  return required > 0 ? `${count} · ${required} required` : count;
};

/** The generated client types the settings route as `unknown` — read it defensively. */
export const asFormDefinition = (value: unknown): FormDefinitionRead | null => {
  if (typeof value !== "object" || value === null) return null;
  const pages = (value as { pages?: unknown }).pages;
  if (!Array.isArray(pages)) return null;
  const definition = value as FormDefinitionRead;
  return {
    ...definition,
    pages: [...definition.pages].sort((a, b) => a.number - b.number),
    page_count: definition.page_count ?? pages.length,
  };
};
