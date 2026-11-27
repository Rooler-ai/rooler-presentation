import { z } from "zod";

import type { BodyESignImportForm, EsignFormCreate } from "@/shared/api/generated/models";

/**
 * The text a new typed document starts from. `POST /esign/forms` refuses a
 * document with no place for the driver to sign (422), so it starts with the
 * signature line; the editor fills in the rest.
 */
export const ESIGN_BLANK_CONTENT_HTML =
  '<p></p><p>Signature: <span data-field="driver_signature"></span> Date: <span data-field="driver_date"></span></p>';

/** What "Import a PDF" takes (handoff › Importing a PDF): one PDF, at most 15 MB. */
export const ESIGN_IMPORT_ACCEPT = "application/pdf,.pdf";
export const ESIGN_IMPORT_MAX_SIZE = 15 * 1024 * 1024;

const isPdf = (file: Blob) => {
  const type = file.type.toLowerCase();
  if (type) return type === "application/pdf";
  return file instanceof File && file.name.toLowerCase().endsWith(".pdf");
};

const nameField = z.string().trim().min(1, "Name the document").max(255);
/** The backend keeps 60 characters ("49 CFR 376.12"). */
const ruleField = z.string().trim().max(60, "Keep the rule to 60 characters");

/** "New document": `POST /esign/forms` `{name, content_html, rule?}`. */
export const esignNewDocumentSchema = z.object({ name: nameField, rule: ruleField });
export type EsignNewDocumentValues = z.infer<typeof esignNewDocumentSchema>;

export const ESIGN_NEW_DOCUMENT_DEFAULTS: EsignNewDocumentValues = { name: "", rule: "" };

export const newDocumentToCreate = (values: EsignNewDocumentValues): EsignFormCreate => ({
  name: values.name.trim(),
  content_html: ESIGN_BLANK_CONTENT_HTML,
  rule: values.rule.trim() || null,
});

/** "Import a PDF": `POST /esign/forms/import` (multipart `file`, `name`, `rule?`). */
export const esignImportDocumentSchema = z
  .object({
    file: z.custom<File | null>((value) => value === null || value instanceof Blob),
    name: nameField,
    rule: ruleField,
  })
  .superRefine((values, ctx) => {
    if (!(values.file instanceof Blob)) {
      ctx.addIssue({ code: "custom", path: ["file"], message: "Choose a PDF to import" });
    } else if (!isPdf(values.file)) {
      ctx.addIssue({ code: "custom", path: ["file"], message: "Choose a PDF file" });
    } else if (values.file.size > ESIGN_IMPORT_MAX_SIZE) {
      ctx.addIssue({ code: "custom", path: ["file"], message: "The PDF is over 15 MB" });
    }
  });
export type EsignImportDocumentValues = z.infer<typeof esignImportDocumentSchema>;

export const ESIGN_IMPORT_DOCUMENT_DEFAULTS: EsignImportDocumentValues = {
  file: null,
  name: "",
  rule: "",
};

export function importDocumentToBody(values: EsignImportDocumentValues): BodyESignImportForm {
  const body: BodyESignImportForm = { file: values.file as File, name: values.name.trim() };
  const rule = values.rule.trim();
  // Multipart can't carry null: leave the rule out when there is none.
  if (rule) body.rule = rule;
  return body;
}

/** A picked file's name without `.pdf`, to start the name field from. */
export const nameFromFileName = (fileName: string) => fileName.replace(/\.pdf$/i, "").trim();

/** The document editor route (typed / imported PDF; an IRS form opens read-only there). */
export const esignDocumentEditorHref = (formUuid: string) =>
  `/esign/settings/documents/${formUuid}`;
