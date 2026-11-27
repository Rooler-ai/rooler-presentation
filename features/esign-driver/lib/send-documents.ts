import type { EsignDriverSend, EsignTemplateRead } from "@/shared/api/generated/models";
import { capitalize } from "@/shared/lib/format";

/*
 * "Send documents" to a driver on the roster (docs/guides/esign/handoff.md
 * "Sending to a driver"). The generated model types a template's `documents`
 * and `prefill_map` as loose objects; these narrow them to what the dialog
 * shows, and build the request body from the form.
 */

/** One document of a template, as the dialog's checkbox shows it. */
export interface TemplateDocumentOption {
  key: string;
  name: string;
  /** Signing order: `["driver"]`, or `["driver", "carrier"]` for one you countersign. */
  signers: string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** `template.documents[]` → `{key, name, signers}`; entries without a key are dropped. */
export function templateDocuments(
  template: Pick<EsignTemplateRead, "documents"> | null | undefined,
): TemplateDocumentOption[] {
  if (!template) return [];
  return template.documents.flatMap((doc) => {
    if (!isRecord(doc) || typeof doc.key !== "string" || !doc.key) return [];
    const signers = Array.isArray(doc.signers)
      ? doc.signers.filter((signer): signer is string => typeof signer === "string")
      : [];
    return [
      {
        key: doc.key,
        name: typeof doc.name === "string" && doc.name ? doc.name : doc.key,
        signers,
      },
    ];
  });
}

/** The mapped field sources (`prefill_map.fields[].source`), once each, in template order. */
export function templateFieldSources(
  template: Pick<EsignTemplateRead, "prefill_map"> | null | undefined,
): string[] {
  const fields = isRecord(template?.prefill_map) ? template.prefill_map.fields : undefined;
  if (!Array.isArray(fields)) return [];
  const sources: string[] = [];
  for (const field of fields) {
    const source = isRecord(field) ? field.source : undefined;
    if (typeof source === "string" && source && !sources.includes(source)) sources.push(source);
  }
  return sources;
}

/** `unit_number` → "Unit number" — a field source as a form label. */
export function fieldSourceLabel(source: string): string {
  const words = source.replace(/[_-]+/g, " ").trim();
  return words ? capitalize(words) : source;
}

/** True when a kept document is countersigned by the carrier (the lease). */
export function needsCountersigner(
  documents: readonly TemplateDocumentOption[],
  keptKeys: readonly string[],
): boolean {
  return documents.some((doc) => keptKeys.includes(doc.key) && doc.signers.includes("carrier"));
}

export interface SendDocumentsInput {
  templateUuid: string;
  documents: readonly TemplateDocumentOption[];
  keptKeys: readonly string[];
  values: Record<string, string | undefined>;
  email: string;
  countersignerUserUuid: string | null;
}

/**
 * The `POST /esign/drivers/{uuid}/packages` body:
 * - every document kept → no `document_keys` (the whole package);
 * - blank values left out, so the backend fills them from the driver's record;
 * - a blank email → `null` (the driver's own);
 * - the countersigner only when a kept document needs the carrier.
 */
export function buildDriverSendBody(input: SendDocumentsInput): EsignDriverSend {
  const allKept = input.documents.every((doc) => input.keptKeys.includes(doc.key));
  const values: Record<string, string> = {};
  for (const [source, value] of Object.entries(input.values)) {
    const trimmed = value?.trim();
    if (trimmed) values[source] = trimmed;
  }
  const email = input.email.trim();

  return {
    template_uuid: input.templateUuid,
    ...(allKept
      ? {}
      : {
          document_keys: input.documents
            .filter((doc) => input.keptKeys.includes(doc.key))
            .map((doc) => doc.key),
        }),
    values,
    email: email || null,
    countersigner_user_uuid: needsCountersigner(input.documents, input.keptKeys)
      ? input.countersignerUserUuid
      : null,
  };
}

/** "2 of 3 signatures" — the Signatures mockup's count line. */
export function signedCountLabel(signatures: { signed: number; total: number }): string {
  return `${signatures.signed} of ${signatures.total} signatures`;
}
