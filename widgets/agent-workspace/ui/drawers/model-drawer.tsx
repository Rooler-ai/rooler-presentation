"use client";

import type { UseFormReturn } from "react-hook-form";

import type { VoiceAiCatalogEntry, VoiceAiOptionsResponse } from "@/entities/voice-assistant";
import {
  ModelCombobox,
  PROMPT_CACHE_RETENTIONS,
  fromModelValue,
  toModelValue,
  type AssistantFormValues,
} from "@/features/voice-assistants";
import { DisclosureSection } from "@/shared/ui";
import { FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { IconClockStopwatch, IconCpuChip01 } from "@/shared/ui/icons";

import { SelectField, SliderField, TextField } from "../tabs/advanced/field-primitives";
import { SettingCard, drawerControlClass } from "./setting-card";

/** "off" is a form-only sentinel — the mapper sends null. */
const TOOL_STRICT_MODES = [
  { value: "off", label: "Off" },
  {
    value: "strip-parameters-with-unsupported-validation",
    label: "Strip parameters with unsupported validation",
  },
  { value: "strip-unsupported-validation", label: "Strip unsupported validation" },
] as const;

/**
 * The "Advanced" row is the same 50px white field as the cards' controls, so
 * the closed disclosure reads as one more row in the stack rather than a
 * section header. Only the trigger is restyled — the collapsible itself is the
 * shared one.
 */
const DISCLOSURE_CLASS = "rounded-xl border-line bg-surface [&>button]:h-[50px] [&>button]:px-3";

const providerOf = (entries: VoiceAiCatalogEntry[] | undefined, id: string) =>
  entries?.find((e) => e.id === id)?.model_provider ?? null;

/**
 * Body of the Model drawer: everything about the LLM leg. Writes straight into
 * the page's shared draft form — the drawer has no save of its own.
 *
 * Renders a fragment, not a wrapper: the shell's body already owns the padding
 * and the gap between cards, and it renders the leg's intro sentence above
 * these cards.
 */
export function ModelDrawer({
  form,
  options,
}: {
  form: UseFormReturn<AssistantFormValues>;
  options: VoiceAiOptionsResponse | undefined;
}) {
  const modelId = form.watch("model");
  const storedModelProvider = form.watch("model_provider");
  const models = options?.models;

  // Legacy assistants stored only the id — adopt the first matching entry's
  // provider for display; a save then persists it via handleModelChange.
  const modelSelectValue = storedModelProvider
    ? toModelValue(storedModelProvider, modelId)
    : models?.find((e) => e.id === modelId)
      ? toModelValue(providerOf(models, modelId), modelId)
      : modelId;

  const handleModelChange = (next: string, meta?: { autoPick?: boolean }) => {
    const { provider, id } = fromModelValue(next);
    // The catalog's mount-time default must not dirty a pristine draft.
    const shouldDirty = !meta?.autoPick;
    form.setValue("model", id, { shouldDirty });
    form.setValue("model_provider", provider, { shouldDirty });
  };

  return (
    <>
      <SettingCard
        icon={<IconCpuChip01 />}
        title="Model"
        description="The model that generates every reply."
      >
        <FormField
          control={form.control}
          name="model"
          render={() => (
            <FormItem>
              <ModelCombobox
                value={modelSelectValue}
                onChange={handleModelChange}
                entries={models}
                isLoading={!options}
                className={drawerControlClass}
              />
              <FormMessage />
            </FormItem>
          )}
        />
      </SettingCard>

      <SettingCard
        icon={<IconClockStopwatch />}
        title="Temperature"
        description="How much the model varies its wording from one reply to the next."
      >
        <SliderField
          control={form.control}
          name="temperature"
          min={0}
          max={2}
          step={0.1}
          minLabel="Precise"
          maxLabel="Creative"
        />
      </SettingCard>

      <DisclosureSection title="Advanced" className={DISCLOSURE_CLASS}>
        <TextField
          control={form.control}
          name="max_tokens"
          label="Max tokens per turn"
          type="number"
          inputMode="numeric"
          placeholder="250"
          controlClassName={drawerControlClass}
        />
        <TextField
          control={form.control}
          name="num_fast_turns"
          label="Fast turns"
          type="number"
          inputMode="numeric"
          placeholder="0"
          hint="Opening turns answered by a faster model."
          controlClassName={drawerControlClass}
        />
        <SelectField
          control={form.control}
          name="tool_strict_compatibility_mode"
          label="Tool strict compatibility"
          options={TOOL_STRICT_MODES}
          hint="How tool schemas are relaxed for models with limited JSON-schema support."
          controlClassName={drawerControlClass}
        />
        <SelectField
          control={form.control}
          name="prompt_cache_retention"
          label="Prompt cache retention"
          options={PROMPT_CACHE_RETENTIONS}
          controlClassName={drawerControlClass}
        />
        <TextField
          control={form.control}
          name="prompt_cache_key"
          label="Prompt cache key"
          placeholder="dispatch-v2"
          hint="Assistants sharing a key share the cached prompt prefix."
          controlClassName={drawerControlClass}
        />
      </DisclosureSection>
    </>
  );
}
