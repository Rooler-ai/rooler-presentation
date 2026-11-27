"use client";

import { useMemo, useState } from "react";
import type { UseFormReturn } from "react-hook-form";

import { useVoiceAiOptionsQuery } from "@/entities/voice-assistant";
import {
  FIRST_MESSAGE_MODES,
  transcriberProviderSpecificResets,
  voiceProviderSpecificResets,
  type AssistantFormValues,
} from "@/features/voice-assistants";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";

import { resolveCatalog } from "../../model/catalog-selectors";
import { useCatalogDefaults } from "../../model/use-catalog-defaults";
import {
  estimatePipeline,
  segmentsByLeg,
  formatEstimatedCost,
  type PipelineLeg,
} from "../../model/pipeline-estimates";
import { PipelineEstimateStrip } from "../pipeline-estimate-strip";
import { ModelPresetsRow } from "../model-presets-row";
import { ProviderCard, SectionCard, type PipelineMetric } from "../workspace-cards";
import { VariablesStrip } from "../variables-strip";
import { PipelineDrawer } from "../drawers/pipeline-drawer";
import { TranscriberDrawer } from "../drawers/transcriber-drawer";
import { ModelDrawer } from "../drawers/model-drawer";
import { VoiceDrawer } from "../drawers/voice-drawer";

const COST_HINT =
  "Estimated from published list prices, not from your billed calls. The transcriber's figure is the catalog's own per-minute rate; the model and voice legs are priced from published tiers, since the catalog quotes them per token and per character.";
const LATENCY_HINT = "Typical added response time for this leg, as published by the provider.";

/**
 * The pane's default tab: what the pipeline costs and how fast it is, the
 * three legs as read-only summaries, then what the assistant actually says.
 *
 * Editing a leg happens in its drawer — the card is the trigger. Every control
 * writes into the one draft form; nothing here saves on its own, the header's
 * Publish button commits the lot.
 */
export function AssistantTab({
  form,
  variables,
  /** Which assistant the draft currently holds — see `useCatalogDefaults`. */
  seededUuid,
}: {
  form: UseFormReturn<AssistantFormValues>;
  variables: readonly string[];
  seededUuid: string | null;
}) {
  const optionsQuery = useVoiceAiOptionsQuery();
  const [openLeg, setOpenLeg] = useState<PipelineLeg | null>(null);

  const modelId = form.watch("model");
  const storedModelProvider = form.watch("model_provider");
  const voiceId = form.watch("voice_id");
  const voiceProviderField = form.watch("voice_provider");
  const voiceModel = form.watch("voice_model");
  const transcriberProvider = form.watch("transcriber_provider");
  const transcriberModel = form.watch("transcriber_model");
  // The draft value, not the published one — the estimate prices what Publish
  // would send, including a provider swapped on the Call & platform tab.
  const platform = form.watch("provider");

  // Older configs carry no voice_provider — the bundled catalog (all Vapi)
  // supplies it for display until a save persists the field.
  const voiceProvider =
    voiceProviderField ||
    (optionsQuery.data?.voices?.find((v) => v.id === voiceId)?.voice_provider ?? "");
  const modelProvider =
    storedModelProvider ||
    (optionsQuery.data?.models?.find((m) => m.id === modelId)?.model_provider ?? "");

  useCatalogDefaults(form, optionsQuery.data, seededUuid);

  const applyResets = (resets: Partial<AssistantFormValues>) => {
    for (const [key, value] of Object.entries(resets)) {
      // Partial<AssistantFormValues> guarantees key/value agree; TS can't see it here.
      form.setValue(key as keyof AssistantFormValues, value as never, { shouldDirty: true });
    }
  };

  // Catalog resolution and the estimate share one memo: building the override
  // object in render would hand `estimatePipeline` a fresh reference on every
  // keystroke and defeat the memo entirely.
  const { summaries, estimate } = useMemo(() => {
    const resolved = resolveCatalog(optionsQuery.data, {
      model: modelId,
      transcriberProvider,
      transcriberModel,
      voiceProvider,
      voiceModel,
      voiceId,
    });
    return {
      summaries: resolved.summaries,
      estimate: estimatePipeline({
        transcriberProvider,
        transcriberModel,
        model: modelId,
        modelProvider,
        voiceId,
        voiceProvider,
        platform,
        catalog: resolved.overrides,
      }),
    };
  }, [
    optionsQuery.data,
    modelId,
    modelProvider,
    transcriberProvider,
    transcriberModel,
    voiceProvider,
    voiceModel,
    voiceId,
    platform,
  ]);

  const bySegment = segmentsByLeg(estimate);

  /** Latency and cost read off the same segments the bars are drawn from. */
  const legMetrics = (leg: PipelineLeg, quality: PipelineMetric): PipelineMetric[] => {
    const segment = bySegment[leg];
    const latency = segment?.latencyMs;
    const cost = segment?.costPerMin;
    return [
      {
        caption: "Latency",
        hint: LATENCY_HINT,
        value: latency != null ? `${Math.round(latency)}ms` : null,
      },
      {
        caption: "Cost",
        hint: COST_HINT,
        value:
          cost != null
            ? `${segment?.costIsEstimated ? "~" : ""}${formatEstimatedCost(cost)}/min`
            : null,
      },
      quality,
    ];
  };

  return (
    <div className="flex flex-col gap-3">
      <PipelineEstimateStrip estimate={estimate} />

      <ModelPresetsRow
        current={{
          transcriberProvider,
          transcriberModel,
          model: modelId,
          voiceProvider: voiceProviderField,
          voiceId,
        }}
        options={optionsQuery.data}
        onApply={(r) => {
          const set = (key: keyof AssistantFormValues, value: string) =>
            form.setValue(key, value as never, { shouldDirty: true });
          if (r.transcriber && r.transcriber.provider !== transcriberProvider) {
            set("transcriber_provider", r.transcriber.provider);
            applyResets(transcriberProviderSpecificResets());
          }
          if (r.transcriber) {
            set("transcriber_model", r.transcriber.model);
            if (r.transcriber.language) set("transcriber_language", r.transcriber.language);
          }
          set("model", r.model.id);
          set("model_provider", r.model.provider);
          if (r.voice) {
            if (r.voice.provider !== (voiceProviderField || "vapi")) {
              applyResets(voiceProviderSpecificResets());
            }
            set("voice_provider", r.voice.provider);
            set("voice_id", r.voice.id);
            set("voice_model", r.voice.model);
          }
        }}
      />

      <div className="grid gap-2 lg:grid-cols-3">
        <ProviderCard
          kicker="Transcriber"
          leg="transcriber"
          title={summaries.transcriber?.label ?? null}
          provider={
            summaries.transcriber?.provider ??
            (transcriberProvider ? transcriberProvider : "Not configured")
          }
          metrics={legMetrics("transcriber", {
            caption: "Accuracy",
            hint: "Word error rate published for this model — lower is better.",
            value: summaries.transcriber?.quality ?? null,
          })}
          isActive={openLeg === "transcriber"}
          onOpen={() => setOpenLeg("transcriber")}
        />

        <ProviderCard
          kicker="Model"
          leg="model"
          title={summaries.model?.label ?? null}
          provider={summaries.model?.provider ?? modelProvider ?? null}
          metrics={legMetrics("model", {
            caption: "Intelligence",
            hint: "The provider's published reasoning score — higher is better.",
            value: summaries.model?.quality ?? null,
          })}
          isActive={openLeg === "model"}
          onOpen={() => setOpenLeg("model")}
        />

        <ProviderCard
          kicker="Voice"
          leg="voice"
          title={summaries.voice?.label ?? null}
          provider={summaries.voice?.provider ?? (voiceProvider || null)}
          metrics={legMetrics("voice", {
            caption: "Humanness",
            hint: "How natural this voice model sounds, as scored by the provider.",
            value: summaries.voice?.quality ?? null,
          })}
          isActive={openLeg === "voice"}
          onOpen={() => setOpenLeg("voice")}
        />
      </div>

      <PipelineDrawer leg={openLeg} form={form} onClose={() => setOpenLeg(null)}>
        {openLeg === "transcriber" ? (
          <TranscriberDrawer form={form} options={optionsQuery.data} platform={platform} />
        ) : null}
        {openLeg === "model" ? <ModelDrawer form={form} options={optionsQuery.data} /> : null}
        {openLeg === "voice" ? (
          <VoiceDrawer form={form} options={optionsQuery.data} platform={platform} />
        ) : null}
      </PipelineDrawer>

      <SectionCard
        title="First message"
        description="What the assistant opens with, and who speaks first."
        action={
          <FormField
            control={form.control}
            name="first_message_mode"
            render={({ field }) => (
              <FormItem>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger
                      className="h-9 w-[200px] rounded-[10px] border-line shadow-none"
                      aria-label="First message mode"
                    >
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {FIRST_MESSAGE_MODES.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        }
      >
        <FormField
          control={form.control}
          name="first_message"
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <Textarea
                  {...field}
                  rows={3}
                  placeholder="Hi, this is Rooler dispatch calling about your route today."
                  className="min-h-[110px] resize-y rounded-[14px] border-line bg-surface-card shadow-none"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </SectionCard>

      <VariablesStrip variables={variables} />

      <SectionCard
        title="System prompt"
        description={
          <>
            Use <code className="font-mono text-label-secondary">{"{{placeholders}}"}</code> for
            per-call variables — they become required fields when triggering a call.
          </>
        }
      >
        <FormField
          control={form.control}
          name="system_prompt"
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <Textarea
                  {...field}
                  rows={16}
                  spellCheck={false}
                  placeholder="You are a dispatcher calling {{driver_name}} about load {{load_number}}…"
                  className="resize-y rounded-[14px] border-line bg-surface-card font-mono text-[13px] leading-relaxed shadow-none"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </SectionCard>
    </div>
  );
}
