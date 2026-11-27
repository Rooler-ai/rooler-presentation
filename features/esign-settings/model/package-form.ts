import { z } from "zod";

import type {
  EsignFormRead,
  EsignPackageBuild,
  EsignTemplateRead,
} from "@/shared/api/generated/models";

import {
  ESIGN_PACKAGE_KINDS,
  ESIGN_NEEDS_FIELDS_REASON,
  SEND_WITH_PACKAGE,
  type EsignPackageKind,
} from "./labels";

/**
 * "New package" / "Edit package" — a package built from the company's
 * documents (docs/guides/esign/handoff.md › Packages built from documents):
 * `POST /esign/templates/packages` or `PUT /esign/templates/{uuid}/package`,
 * `{name, kind, position_types, documents: [{form_uuid, send_on}]}`. The
 * server checks the same rules (422) and its sentence wins if they drift.
 */
export const esignPackageFormSchema = z.object({
  name: z.string().trim().min(1, "Name the package").max(255),
  kind: z.enum(ESIGN_PACKAGE_KINDS),
  /** Empty means any position. */
  position_types: z.array(z.string()),
  documents: z
    .array(
      z.object({
        form_uuid: z.string().min(1),
        send_on: z.enum([SEND_WITH_PACKAGE, "start_date"]),
      }),
    )
    .min(1, "Add at least one document to the package."),
});

export type EsignPackageFormValues = z.infer<typeof esignPackageFormSchema>;
export type EsignPackageDocumentValues = EsignPackageFormValues["documents"][number];

/** Built from the company's documents (Rooler owns its Documenso template), not mapped by hand. */
export const isBuiltPackage = (template: EsignTemplateRead) => Array.isArray(template.form_refs);

const asKind = (kind: string): EsignPackageKind =>
  (ESIGN_PACKAGE_KINDS as readonly string[]).includes(kind) ? (kind as EsignPackageKind) : "other";

/**
 * The documents of a built package, in order. `form_refs` holds internal ids
 * only; each `documents[]` entry carries `form_uuid` and `send_on`.
 */
export function packageDocumentsOf(template: EsignTemplateRead): EsignPackageDocumentValues[] {
  return (template.documents ?? []).flatMap((doc) => {
    const formUuid = typeof doc.form_uuid === "string" ? doc.form_uuid : "";
    if (!formUuid) return [];
    return [
      {
        form_uuid: formUuid,
        send_on: doc.send_on === "start_date" ? ("start_date" as const) : SEND_WITH_PACKAGE,
      },
    ];
  });
}

export function packageFormDefaults(template: EsignTemplateRead | null): EsignPackageFormValues {
  if (!template) return { name: "", kind: "package", position_types: [], documents: [] };
  return {
    name: template.name,
    kind: asKind(template.kind),
    position_types: [...(template.position_types ?? [])],
    documents: packageDocumentsOf(template),
  };
}

export function packageFormToBuild(values: EsignPackageFormValues): EsignPackageBuild {
  return {
    name: values.name.trim(),
    kind: values.kind,
    position_types: values.position_types,
    documents: values.documents.map((doc) => ({
      form_uuid: doc.form_uuid,
      send_on: doc.send_on === "start_date" ? "start_date" : null,
    })),
  };
}

/** Why a document can't go in a package, or null when it can. */
export const formUnpickableReason = (form: EsignFormRead) =>
  form.needs_fields ? ESIGN_NEEDS_FIELDS_REASON : null;

/**
 * Whether any of these documents still has `[[bracketed]]` parts — such a
 * package can't be sent (409). The forms list is the fresher source; a
 * document it doesn't have falls back to the package's own `blanks`.
 */
export function packageHasBlanks(
  documents: ReadonlyArray<{ form_uuid: string; blanks?: unknown }>,
  formsByUuid: ReadonlyMap<string, EsignFormRead>,
): boolean {
  return documents.some((doc) => {
    const form = formsByUuid.get(doc.form_uuid);
    const blanks = form ? form.blanks : typeof doc.blanks === "number" ? doc.blanks : 0;
    return blanks > 0;
  });
}

/** `packageHasBlanks` for a template row of the Packages view. */
export function templateHasBlanks(
  template: EsignTemplateRead,
  formsByUuid: ReadonlyMap<string, EsignFormRead>,
): boolean {
  const documents = (template.documents ?? []).flatMap((doc) =>
    typeof doc.form_uuid === "string" ? [{ form_uuid: doc.form_uuid, blanks: doc.blanks }] : [],
  );
  return packageHasBlanks(documents, formsByUuid);
}
