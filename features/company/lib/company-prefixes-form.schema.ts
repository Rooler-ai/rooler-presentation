import { z } from "zod";

import type { PrefixRead, PrefixUpsert } from "@/shared/api/generated/models";

/** A prefix the company can set (`PrefixUpsert` minus the company). */
export type PrefixFieldName = Exclude<keyof PrefixUpsert, "company_uuid">;

/** Matches OpenAPI PrefixUpsert string fields (maxLength 20). */
const prefixValue = z.string().max(20, "Use at most 20 characters");

/** A form over some of the company's prefixes: one string per field, "" = cleared. */
export const prefixesFormSchema = (names: readonly PrefixFieldName[]) =>
  z.object(Object.fromEntries(names.map((name) => [name, prefixValue])));

export type PrefixesFormValues = Partial<Record<PrefixFieldName, string>>;

/** The form's values from the stored row ("" for an unset prefix). */
export const prefixesToFormValues = (
  row: Partial<Pick<PrefixRead, PrefixFieldName>>,
  names: readonly PrefixFieldName[],
): PrefixesFormValues =>
  Object.fromEntries(names.map((name) => [name, row[name] ?? ""])) as PrefixesFormValues;

/**
 * The PUT body: only the form's own fields, trimmed, an empty one as null. The
 * backend writes only the fields sent, so a section never clears another's.
 */
export const prefixesFormValuesToUpsert = (values: PrefixesFormValues): PrefixUpsert => {
  const body: PrefixUpsert = {};
  for (const [name, value] of Object.entries(values) as [PrefixFieldName, string | undefined][]) {
    const trimmed = (value ?? "").trim();
    body[name] = trimmed === "" ? null : trimmed;
  }
  return body;
};

/** Administration › Accounting's two prefixes. */
export const LOAD_INVOICE_PREFIX_FIELDS = ["load_prefix", "batch_invoice_prefix"] as const;

export const companyPrefixesFormSchema = prefixesFormSchema(LOAD_INVOICE_PREFIX_FIELDS);
export type CompanyPrefixesFormValues = Pick<
  Record<PrefixFieldName, string>,
  (typeof LOAD_INVOICE_PREFIX_FIELDS)[number]
>;
export const companyPrefixesFormValuesToUpsert = (values: CompanyPrefixesFormValues) =>
  prefixesFormValuesToUpsert(values);
