"use client";

import type { TemplatePreviewProps } from "../model/template-registry";

import { layoutPreviewByCatalogName } from "./layout-previews/by-catalog-name";
import { InvoiceSchemaPreview } from "./invoice-schema-preview";

/** Dynamic preview: layout HTML by `template.name`, otherwise toggle list fallback. */
export const DynamicLayoutPreview = (props: TemplatePreviewProps) => {
  const Specific = layoutPreviewByCatalogName[props.template.name];
  if (Specific) {
    return <Specific {...props} />;
  }
  return <InvoiceSchemaPreview {...props} />;
};
