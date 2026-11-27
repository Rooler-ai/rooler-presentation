"use client";

import { ScrollArea } from "@/shared/ui/components/scroll-area";
import { SwitchList } from "@/shared/ui/switch-list";

import type { TemplateSettingsFormProps } from "../model/template-registry";
import type { TemplateParamFieldDescriptor } from "../lib/template-params-field-schema";

export type TemplateParamsSchemaSettingsFormProps = TemplateSettingsFormProps<Record<string, unknown>> & {
  schema: Record<string, TemplateParamFieldDescriptor>;
};

export const TemplateParamsSchemaSettingsForm = ({
  schema,
  values,
  onChange,
  disabled,
  onPreviewHighlightParamKey,
}: TemplateParamsSchemaSettingsFormProps) => {
  const entries = Object.entries(schema)
    .filter(([, d]) => d.type === "boolean")
    .sort(([, a], [, b]) => a.label.localeCompare(b.label));

  const normalize = (): Record<string, unknown> => {
    const base: Record<string, unknown> = {};
    for (const [key, desc] of entries) {
      const current = values[key];
      if (typeof current === "boolean") base[key] = current;
      else base[key] = typeof desc.default === "boolean" ? desc.default : false;
    }
    return base;
  };

  const v = normalize();

  return (
    <ScrollArea className="h-[min(420px,50vh)] rounded-xl border border-border bg-muted/10">
      <div className="space-y-0 p-4">
        <SwitchList
          items={entries.map(([key, desc]) => ({
            key,
            label: desc.label,
            description: desc.required ? "Required" : undefined,
            checked: Boolean(v[key]),
            disabled,
            onHover: (hovered) => onPreviewHighlightParamKey?.(hovered ? key : null),
            onCheckedChange: (checked) =>
              onChange({
                ...v,
                [key]: Boolean(checked),
              }),
          }))}
        />
      </div>
    </ScrollArea>
  );
};
