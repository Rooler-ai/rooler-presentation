import { isRecord } from "../model/template-registry";

/** Field descriptor in catalog `TemplateRead.params`. */
export type TemplateParamFieldDescriptor = {
  type: string;
  label: string;
  default?: unknown;
  required?: boolean;
};

export const isTemplateParamFieldDescriptor = (v: unknown): v is TemplateParamFieldDescriptor => {
  if (!isRecord(v)) return false;
  return typeof v.type === "string" && typeof v.label === "string" && "default" in v;
};

/** Catalog.params whose values are field descriptors (not flat company boolean payload). */
export const catalogParamsLooksLikeFieldSchema = (
  params: Record<string, unknown> | null | undefined,
): params is Record<string, TemplateParamFieldDescriptor> => {
  if (!params || Object.keys(params).length === 0) return false;
  const first = Object.values(params)[0];
  return isTemplateParamFieldDescriptor(first);
};

export const booleanDefaultsFromFieldSchema = (
  schema: Record<string, TemplateParamFieldDescriptor>,
): Record<string, boolean> => {
  const out: Record<string, boolean> = {};
  for (const [key, desc] of Object.entries(schema)) {
    if (desc.type !== "boolean") continue;
    out[key] = typeof desc.default === "boolean" ? desc.default : false;
  }
  return out;
};

/** Merge saved company params (flat booleans) on top of catalog defaults. */
export const mergeBooleanCompanyOverrides = (
  defaults: Record<string, boolean>,
  companyParams: Record<string, unknown> | null | undefined,
): Record<string, unknown> => {
  const out: Record<string, unknown> = { ...defaults };
  if (!companyParams) return out;
  for (const key of Object.keys(defaults)) {
    const v = companyParams[key];
    if (typeof v === "boolean") out[key] = v;
  }
  return out;
};
