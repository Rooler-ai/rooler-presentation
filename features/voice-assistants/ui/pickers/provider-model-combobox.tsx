"use client";

import { useMemo } from "react";

import type {
  ProviderInfo,
  TranscriberMetrics,
  VoiceModelMetrics,
} from "@/entities/voice-assistant";
import { Input } from "@/shared/ui/components/input";

import {
  CatalogCombobox,
  PickerFieldLabel,
  type CatalogComboboxRow,
  type CatalogSortOption,
} from "./catalog-combobox";
import { providerModelMetricParts } from "./metric-badges";

const CUSTOM = "__custom__";

const SORTS: Record<"voice" | "transcriber", CatalogSortOption[]> = {
  transcriber: [
    { key: "latency", label: "Latency" },
    { key: "quality", label: "Accuracy (WER)" },
    { key: "cost", label: "Cost" },
  ],
  voice: [
    { key: "latency", label: "Latency" },
    { key: "quality", label: "Humanness", desc: true },
    { key: "cost", label: "Cost" },
  ],
};

function sortValues(
  kind: "voice" | "transcriber",
  metrics: VoiceModelMetrics | TranscriberMetrics | null | undefined,
): CatalogComboboxRow["sort"] {
  if (!metrics) return undefined;
  if (kind === "transcriber") {
    const m = metrics as TranscriberMetrics;
    return { latency: m.latency_ms, quality: m.wer, cost: m.cost_per_1k_min };
  }
  const m = metrics as VoiceModelMetrics;
  return { latency: m.latency_ms, quality: m.humanness, cost: m.cost_per_1m_chars };
}

/**
 * Provider + model as ONE picker over the `voice_providers` /
 * `transcriber_providers` catalog. Picking a row writes both fields at once
 * through `onChange`.
 *
 * Providers that take a free-text model (`accepts_custom_model`, or no
 * catalog models) get one "Custom model" / "Default" row; choosing it
 * reveals an input for the id. A legacy provider the catalog doesn't know
 * renders as a "Custom" row so old assistants stay editable.
 */
export function ProviderModelCombobox({
  kind,
  providers,
  isLoading,
  provider,
  model,
  onChange,
  ariaLabel,
  className,
}: {
  kind: "voice" | "transcriber";
  providers?: ProviderInfo[];
  isLoading?: boolean;
  provider: string;
  model: string;
  onChange: (next: { provider: string; model: string }) => void;
  ariaLabel: string;
  className?: string;
}) {
  const known = useMemo(() => providers ?? [], [providers]);
  const info = known.find((p) => p.provider === provider) ?? null;
  const modelWord = info?.model_field === "version" ? "version" : "model";
  const selectedEntry = info?.models.find((m) => m.id === model) ?? null;
  const usesCustomModel =
    info !== null && (info.accepts_custom_model || (info.models.length === 0 && model !== ""));

  const rows = useMemo<CatalogComboboxRow[]>(() => {
    const out: CatalogComboboxRow[] = [];
    for (const p of known) {
      for (const m of p.models) {
        out.push({
          key: `${p.provider}::${m.id}`,
          providerId: p.provider,
          providerLabel: p.label,
          label: m.label,
          detail: providerModelMetricParts(kind, m.metrics),
          sort: sortValues(kind, m.metrics),
          searchText: m.id,
        });
      }
      if (p.accepts_custom_model || p.models.length === 0) {
        out.push({
          key: `${p.provider}::${CUSTOM}`,
          providerId: p.provider,
          providerLabel: p.label,
          label: p.models.length === 0 ? "Default" : "Custom model",
          detail: [],
        });
      }
    }
    // Legacy provider/model the catalog no longer lists — keep it selectable.
    if (provider && !info) {
      out.push({
        key: `${provider}::legacy`,
        providerId: provider,
        providerLabel: provider,
        label: model ? `${provider} · ${model}` : provider,
        detail: ["Custom"],
        mono: true,
      });
    }
    return out;
  }, [known, kind, provider, model, info]);

  const selectedKey = info
    ? selectedEntry
      ? `${info.provider}::${selectedEntry.id}`
      : `${info.provider}::${CUSTOM}`
    : provider
      ? `${provider}::legacy`
      : null;

  return (
    <div className="flex flex-col gap-2">
      <CatalogCombobox
        rows={rows}
        providers={known.map((p) => ({ id: p.provider, label: p.label }))}
        selectedKey={selectedKey}
        onSelect={(row) => {
          if (row.key.endsWith("::legacy")) return;
          const isCustom = row.key.endsWith(`::${CUSTOM}`);
          const keepCustom = isCustom && row.providerId === provider;
          onChange({
            provider: row.providerId,
            model: isCustom ? (keepCustom ? model : "") : row.key.slice(row.providerId.length + 2),
          });
        }}
        sortOptions={SORTS[kind]}
        isLoading={isLoading}
        placeholder={`Select ${modelWord}`}
        ariaLabel={ariaLabel}
        className={className}
      />

      {usesCustomModel || (provider !== "" && !info) ? (
        <div className="flex flex-col gap-1">
          <PickerFieldLabel>{modelWord === "version" ? "Version" : "Model"} id</PickerFieldLabel>
          <Input
            value={model}
            onChange={(e) => onChange({ provider, model: e.target.value })}
            placeholder={`Custom ${modelWord} id`}
            autoComplete="off"
            aria-label={`${ariaLabel} id`}
            className={className}
          />
        </div>
      ) : null}
    </div>
  );
}
