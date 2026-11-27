"use client";

import type { UseFormReturn } from "react-hook-form";

import type { VoiceAiOptionsResponse } from "@/entities/voice-assistant";
import {
  ProviderModelCombobox,
  SMART_ENDPOINTING_MODES,
  transcriberProviderSpecificResets,
  type AssistantFormValues,
  transcriberSupports,
} from "@/features/voice-assistants";
import { DisclosureSection, SegmentedControl } from "@/shared/ui";
import { FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import {
  IconClockStopwatch,
  IconMicrophone01,
  IconSwitchHorizontal02,
  IconTag03,
  IconTranslate01,
} from "@/shared/ui/icons";

import { TranscriberFallbackRows } from "../tabs/advanced/fallback-rows";
import { JsonField, SliderField, SwitchRow, TextField } from "../tabs/advanced/field-primitives";
import { LanguageSelect } from "./language-select";
import { SettingCard, drawerControlClass } from "./setting-card";

/**
 * The card title is the field's visible label, so the primitive's own label is
 * kept for screen readers only rather than repeated above a 50px control.
 */
const hiddenLabel = "[&>label]:sr-only";

/** Advanced's chrome: the drawer's 50px white row instead of the tabs' 36px one. */
const advancedClass = "rounded-xl bg-surface [&>button]:h-[50px]";

/**
 * Body of the Transcriber leg's drawer. Renders the stack of setting cards only
 * — the shell owns the header, the leg's intro sentence, the scroll container
 * and the Cancel / Save footer, and the page's single Publish commits every
 * field here along with the rest of the draft.
 */
export function TranscriberDrawer({
  form,
  options,
  platform,
}: {
  form: UseFormReturn<AssistantFormValues>;
  options: VoiceAiOptionsResponse | undefined;
  /** The call-type platform (`provider` field) — LiveKit can't run Vapi's own transcriber. */
  platform: string;
}) {
  const providers =
    platform === "livekit"
      ? options?.transcriber_providers?.filter((p) => p.provider !== "vapi")
      : options?.transcriber_providers;
  const provider = form.watch("transcriber_provider");
  const model = form.watch("transcriber_model");
  // Per-provider keys are hidden, not disabled, where the provider does not
  // take them — Vapi rejects the call outright if they reach it.
  const supports = (field: Parameters<typeof transcriberSupports>[1]) =>
    transcriberSupports(provider, field);

  const applyResets = (resets: Partial<AssistantFormValues>) => {
    for (const [key, value] of Object.entries(resets)) {
      // Partial<AssistantFormValues> guarantees key/value agree; TS can't see it here.
      form.setValue(key as keyof AssistantFormValues, value as never, { shouldDirty: true });
    }
  };

  // One pick writes both fields; §4.1 — a provider switch first clears the
  // provider-specific fields, then the chosen model lands on top.
  const handlePick = (next: { provider: string; model: string }) => {
    if (next.provider !== provider) {
      form.setValue("transcriber_provider", next.provider, { shouldDirty: true });
      applyResets(transcriberProviderSpecificResets());
    }
    if (next.model !== form.getValues("transcriber_model")) {
      form.setValue("transcriber_model", next.model, { shouldDirty: true });
    }
  };

  return (
    <>
      <SettingCard
        icon={<IconMicrophone01 />}
        title="Model"
        description="Provider and model that transcribe the caller"
      >
        {/* The combobox already draws the provider mark, the model and its
            metric line — it only needs the drawer's taller white row. */}
        <ProviderModelCombobox
          kind="transcriber"
          ariaLabel="Transcriber model"
          providers={providers}
          // The shell owns the catalog query — no options yet means it is still in flight.
          isLoading={options === undefined}
          provider={provider}
          model={model}
          onChange={handlePick}
          className={drawerControlClass}
        />
      </SettingCard>

      <SettingCard
        icon={<IconTranslate01 />}
        title="Language"
        description="What the transcriber expects to hear."
      >
        <LanguageSelect
          control={form.control}
          name="transcriber_language"
          ariaLabel="Transcriber language"
        />
      </SettingCard>

      <SettingCard
        icon={<IconSwitchHorizontal02 />}
        title="Intelligent turn-taking"
        description="Model-based detection of when the caller is done talking."
      >
        <FormField
          control={form.control}
          name="smart_endpointing"
          render={({ field }) => (
            // Tri-state, not a toggle: a boolean would collapse "livekit" into
            // "vapi" on the next save.
            <FormItem className="justify-items-start gap-1.5">
              <SegmentedControl
                value={field.value}
                onValueChange={field.onChange}
                options={SMART_ENDPOINTING_MODES}
                size="md"
                className="flex w-full rounded-xl [&>button]:w-auto [&>button]:flex-1"
                ariaLabel="Intelligent turn-taking"
              />
              <FormMessage />
            </FormItem>
          )}
        />
      </SettingCard>

      <SettingCard
        icon={<IconClockStopwatch />}
        title="End-of-turn wait"
        description="Silence after the caller stops before the assistant starts speaking."
      >
        {/* Max is the schema's 5s, not the 3s of the reference design — a lower
            ceiling would silently rewrite an assistant stored above it. */}
        <SliderField
          control={form.control}
          name="start_speaking_wait_seconds"
          min={0}
          max={5}
          step={0.1}
          minLabel="0 sec"
          maxLabel="5 sec"
        />
      </SettingCard>

      {supports("keywords") ? (
        <SettingCard
          icon={<IconTag03 />}
          title="Keywords"
          description="Boost recognition of names, jargon and product terms."
        >
          <TextField
            control={form.control}
            name="transcriber_keywords_csv"
            label="Comma-separated terms"
            placeholder="Comma-separated terms"
            containerClassName={hiddenLabel}
            controlClassName={drawerControlClass}
          />
        </SettingCard>
      ) : null}

      <DisclosureSection title="Advanced" className={advancedClass}>
        {/* Denoising has no card in the design but still has to be settable. */}
        <SwitchRow
          control={form.control}
          name="background_denoising_enabled"
          label="Background denoising"
          description="Strip road, cab and street noise before transcription."
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {supports("smartFormat") ? (
            <SwitchRow
              control={form.control}
              name="transcriber_smart_format"
              label="Smart formatting"
              description="Punctuation, casing and paragraphing in transcripts."
            />
          ) : null}
          {supports("numerals") ? (
            <SwitchRow
              control={form.control}
              name="transcriber_numerals"
              label="Numerals"
              description="Write numbers as digits instead of words."
            />
          ) : null}
          {supports("endpointing") ? (
            <TextField
              control={form.control}
              name="transcriber_endpointing_ms"
              label="Endpointing (ms)"
              type="number"
              inputMode="numeric"
              placeholder="10"
              hint="10 – 500. Silence before a phrase is finalized."
            />
          ) : null}
          {supports("confidenceThreshold") ? (
            <TextField
              control={form.control}
              name="transcriber_confidence_threshold"
              label="Confidence threshold"
              type="number"
              inputMode="decimal"
              placeholder="0.4"
              hint="0 – 1. Words below it are dropped."
            />
          ) : null}
          <TextField
            control={form.control}
            name="on_punctuation_seconds"
            label="After punctuation (s)"
            type="number"
            inputMode="decimal"
            placeholder="0.1"
            hint="0 – 3. Utterance ends with punctuation."
          />
          <TextField
            control={form.control}
            name="on_no_punctuation_seconds"
            label="Without punctuation (s)"
            type="number"
            inputMode="decimal"
            placeholder="1.5"
            hint="0 – 3."
          />
          <TextField
            control={form.control}
            name="on_number_seconds"
            label="After a number (s)"
            type="number"
            inputMode="decimal"
            placeholder="0.5"
            hint="0 – 3. Caller may still be reciting digits."
          />
          <TextField
            control={form.control}
            name="stop_speaking_num_words"
            label="Interrupt after (words)"
            type="number"
            inputMode="numeric"
            placeholder="0"
            hint="0 – 10. Caller words before the assistant stops. 0 = use voice detection."
          />
          <TextField
            control={form.control}
            name="stop_speaking_voice_seconds"
            label="Interrupt after voice (s)"
            type="number"
            inputMode="decimal"
            placeholder="0.2"
            hint="0 – 0.5. Caller speech duration that counts as an interruption."
          />
          <TextField
            control={form.control}
            name="stop_speaking_backoff_seconds"
            label="Back-off after interruption (s)"
            type="number"
            inputMode="decimal"
            placeholder="1"
            hint="0 – 10. Silence the assistant holds once interrupted."
          />
        </div>

        <JsonField
          control={form.control}
          name="transcriber_options_json"
          label="Transcriber options (JSON)"
          hint="Provider-specific settings, passed through as-is."
        />

        <TranscriberFallbackRows form={form} />
      </DisclosureSection>
    </>
  );
}
