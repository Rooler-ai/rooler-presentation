import type { TemplateRead } from "@/shared/api/generated/models";

import type { TemplateParamFieldDescriptor } from "./template-params-field-schema";
import { catalogParamsLooksLikeFieldSchema } from "./template-params-field-schema";

export type InvoicePreviewResolved = {
  schema: Record<string, TemplateParamFieldDescriptor>;
  flags: Record<string, boolean>;
};

/** Catalog schema + resolved booleans for preview (company overrides on top of descriptor defaults). */
export const resolveInvoicePreviewSchemaAndFlags = (
  template: TemplateRead,
  companyParams: Record<string, unknown> | null,
): InvoicePreviewResolved | null => {
  const schema = template.params;
  if (!catalogParamsLooksLikeFieldSchema(schema)) return null;

  const raw = companyParams ?? {};
  const flags: Record<string, boolean> = {};
  for (const [key, desc] of Object.entries(schema)) {
    if (desc.type !== "boolean") continue;
    flags[key] = typeof raw[key] === "boolean" ? raw[key] : Boolean(desc.default);
  }

  return { schema, flags };
};
