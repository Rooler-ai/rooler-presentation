import type { ComponentType } from "react";

import type { TemplateRead } from "@/shared/api/generated/models";

export type TemplatePreviewProps = {
  template: TemplateRead;
  companyParams: Record<string, unknown> | null;
  /** Matches catalog param key (same as settings switch row). */
  highlightedParamKey?: string | null;
};

export type TemplateSettingsFormProps<TValues extends Record<string, unknown>> = {
  values: TValues;
  onChange: (next: TValues) => void;
  disabled?: boolean;
  /** Drive preview region highlight when hovering a boolean switch row. */
  onPreviewHighlightParamKey?: (key: string | null) => void;
};

export type TemplateRegistryItem<TValues extends Record<string, unknown>> = {
  uuid: string;
  title: string;
  /**
   * Defaults for the settings UI — merge catalog field defaults with company overrides.
   */
  getDefaults: (input: { catalog: TemplateRead; companyParams: Record<string, unknown> | null }) => TValues;
  /** Map form values to CompanyTemplate create/update `params` payload */
  valuesToParams: (values: Record<string, unknown>) => Record<string, unknown> | null;
  Preview: ComponentType<TemplatePreviewProps>;
  SettingsForm: ComponentType<TemplateSettingsFormProps<TValues>>;
};

export type UnknownTemplateRegistryItem = TemplateRegistryItem<Record<string, unknown>>;

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export const mergeParams = (
  base: Record<string, unknown> | null,
  override: Record<string, unknown> | null,
): Record<string, unknown> | null => {
  if (!base && !override) return null;
  return {
    ...(base ?? {}),
    ...(override ?? {}),
  };
};

