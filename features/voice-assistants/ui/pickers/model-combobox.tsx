"use client";

import { useMemo } from "react";

import type { VoiceAiCatalogEntry } from "@/entities/voice-assistant";

import {
  CatalogCombobox,
  type CatalogComboboxRow,
  type CatalogSortOption,
} from "./catalog-combobox";
import { modelMetricParts } from "./metric-badges";
import { fromModelValue, toModelValue } from "./model-value";

const SORTS: CatalogSortOption[] = [
  { key: "latency", label: "Latency" },
  { key: "intelligence", label: "Intelligence", desc: true },
  { key: "cost", label: "Cost (output)" },
  { key: "context", label: "Context length", desc: true },
];

/**
 * LLM picker over `/voice/assistants/options` models — one searchable list
 * across providers with the "Recommended" entries pinned on top. Values are
 * provider-qualified ("provider::id") because the catalog repeats ids across
 * providers (claude-* via anthropic AND bedrock/vertex).
 *
 * An off-catalog value (legacy assistant) is kept as a "Custom" row so it
 * doesn't silently reset when the drawer is opened.
 */
export function ModelCombobox({
  value,
  onChange,
  entries,
  isLoading,
  className,
}: {
  /** Provider-qualified ("provider::id") or a bare legacy id. */
  value: string;
  onChange: (next: string) => void;
  entries?: VoiceAiCatalogEntry[];
  isLoading?: boolean;
  className?: string;
}) {
  const rows = useMemo<CatalogComboboxRow[]>(() => {
    const out = (entries ?? []).map<CatalogComboboxRow>((e) => ({
      key: toModelValue(e.model_provider, e.id),
      providerId: e.model_provider ?? "",
      providerLabel: e.model_provider ?? "Other",
      label: e.label,
      detail: modelMetricParts(e.metrics),
      recommended: e.recommended,
      sort: e.metrics
        ? {
            latency: e.metrics.latency_ms,
            intelligence: e.metrics.intelligence,
            cost: e.metrics.cost_per_1m_tokens?.output,
            context: e.metrics.context_length,
          }
        : undefined,
      searchText: e.id,
    }));
    if (value && !out.some((r) => r.key === value)) {
      const { provider, id } = fromModelValue(value);
      out.push({
        key: value,
        providerId: provider,
        providerLabel: provider || "Custom",
        label: id,
        detail: ["Custom"],
        mono: true,
      });
    }
    return out;
  }, [entries, value]);

  const providers = useMemo(() => {
    const seen = new Map<string, string>();
    for (const e of entries ?? []) {
      const id = e.model_provider ?? "";
      if (!seen.has(id)) seen.set(id, id || "Other");
    }
    return [...seen].map(([id, label]) => ({ id, label }));
  }, [entries]);

  return (
    <CatalogCombobox
      rows={rows}
      providers={providers}
      selectedKey={value || null}
      onSelect={(row) => onChange(row.key)}
      sortOptions={SORTS}
      isLoading={isLoading}
      placeholder="Select model"
      searchPlaceholder="Search models"
      ariaLabel="Model"
      className={className}
    />
  );
}
