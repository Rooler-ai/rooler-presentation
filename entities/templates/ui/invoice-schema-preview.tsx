"use client";

import { Badge } from "@/shared/ui/components/badge";

import type { TemplatePreviewProps } from "../model/template-registry";
import { resolveInvoicePreviewSchemaAndFlags } from "../lib/resolve-invoice-preview-schema-and-flags";
import { invoicePreviewHighlightCn } from "../lib/invoice-preview-highlight-cn";

export const InvoiceSchemaPreview = ({ template, companyParams, highlightedParamKey }: TemplatePreviewProps) => {
  const resolved = resolveInvoicePreviewSchemaAndFlags(template, companyParams);
  if (!resolved) {
    return (
      <div className="text-muted-foreground rounded-xl border p-4 text-sm">
        Preview is unavailable: catalog params are not in the field-schema format.
      </div>
    );
  }

  const { schema, flags } = resolved;

  return (
    <div className="bg-background text-foreground rounded-xl border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div>
          <p className="text-sm font-semibold">{template.name}</p>
          <p className="text-muted-foreground text-xs">{template.type} • toggle wiring preview</p>
        </div>
      </div>
      <ul className="mt-3 grid max-h-[280px] gap-2 overflow-y-auto text-xs sm:grid-cols-2 md:grid-cols-3">
        {Object.entries(schema).map(([key, desc]) => {
          if (desc.type !== "boolean") return null;
          const on = flags[key] ?? false;
          return (
            <li
              key={key}
              className={invoicePreviewHighlightCn(
                key,
                highlightedParamKey,
                "flex items-start justify-between gap-2 rounded-md border px-2 py-1.5",
              )}
            >
              <span className="text-muted-foreground line-clamp-2">{desc.label}</span>
              <Badge variant={on ? "secondary" : "outline"} className="shrink-0 text-[10px]">
                {on ? "On" : "Off"}
              </Badge>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
