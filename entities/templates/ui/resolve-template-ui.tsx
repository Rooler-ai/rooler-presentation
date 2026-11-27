"use client";

import type { TemplateRead } from "@/shared/api/generated/models";

import type {
  TemplateSettingsFormProps,
  UnknownTemplateRegistryItem,
} from "../model/template-registry";
import { getTemplateRegistryItem } from "../model/registry";
import {
  booleanDefaultsFromFieldSchema,
  catalogParamsLooksLikeFieldSchema,
  mergeBooleanCompanyOverrides,
} from "../lib/template-params-field-schema";
import { DynamicLayoutPreview } from "./dynamic-layout-preview";
import { TemplateParamsSchemaSettingsForm } from "./template-params-schema-settings-form";

const createInvoiceSchemaDrivenItem = (
  template: TemplateRead,
): UnknownTemplateRegistryItem | null => {
  const raw = template.params;
  if (!raw || !catalogParamsLooksLikeFieldSchema(raw)) return null;

  const schema = raw;

  const SettingsForm = (props: TemplateSettingsFormProps<Record<string, unknown>>) => (
    <TemplateParamsSchemaSettingsForm schema={schema} {...props} />
  );

  return {
    uuid: template.uuid,
    title: template.name,
    getDefaults: ({ catalog, companyParams }) => {
      const p = catalog.params;
      if (!catalogParamsLooksLikeFieldSchema(p)) return {};
      const defs = booleanDefaultsFromFieldSchema(p);
      return mergeBooleanCompanyOverrides(defs, companyParams);
    },
    valuesToParams: (values) => {
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(schema)) {
        const desc = schema[key];
        if (!desc || desc.type !== "boolean") continue;
        const val = values[key];
        if (typeof val === "boolean") out[key] = val;
      }
      return Object.keys(out).length > 0 ? out : null;
    },
    Preview: DynamicLayoutPreview,
    SettingsForm,
  };
};

/**
 * Explicit registry entries (rare) or auto-generated UI from catalog `TemplateRead.params` field schema.
 *
 * Not gated on `template.type`: `createInvoiceSchemaDrivenItem` (named for its
 * first consumer, invoice) already bails to `null` when `params` isn't a field
 * schema, so any catalog type built that way — statement, bill, and whatever
 * comes next — gets the same generic toggle-driven settings form and preview
 * without this needing to list types by hand.
 */
export const resolveTemplateUi = (template: TemplateRead): UnknownTemplateRegistryItem | null => {
  const explicit = getTemplateRegistryItem(template.uuid);
  if (explicit) return explicit;

  return createInvoiceSchemaDrivenItem(template);
};
