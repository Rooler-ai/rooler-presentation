"use client";

import type { UseFormReturn } from "react-hook-form";

import type { VoiceAiCatalogEntry, VoiceAiOptionsResponse } from "@/entities/voice-assistant";
import {
  BACKGROUND_SOUNDS,
  PREVIEWABLE_VOICE_PROVIDERS,
  ProviderModelCombobox,
  VoiceCombobox,
  voiceProviderSpecificResets,
  type AssistantFormValues,
} from "@/features/voice-assistants";
import { DisclosureSection, SegmentedControl } from "@/shared/ui";
import { FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import {
  IconClockStopwatch,
  IconPlay,
  IconSignal02,
  IconTool01,
  IconTranslate01,
} from "@/shared/ui/icons";
import { Input } from "@/shared/ui/components/input";

import { VoiceFallbackRows } from "../tabs/advanced/fallback-rows";
import { JsonField, SliderField, SwitchRow } from "../tabs/advanced/field-primitives";
import { LanguageSelect } from "./language-select";
import { SettingCard, drawerControlClass } from "./setting-card";

const providerOf = (entries: VoiceAiCatalogEntry[] | undefined, voiceId: string) =>
  entries?.find((e) => e.id === voiceId)?.voice_provider ?? null;

/** Full-width segmented track, the drawer's 12px radius on the drawer's fields. */
const drawerSegmentedClass = "flex w-full rounded-xl [&>button]:flex-1";

/** The disclosure as the design draws it: a white 50px row with a 12px radius. */
const drawerDisclosureClass = "rounded-xl bg-surface [&>button]:h-[50px]";

/**
 * Body of the Voice card's drawer — every control writes into the page's
 * shared draft form; the page's single Publish commits them.
 *
 * One setting per card (`SettingCard`), in the same language as the
 * transcriber and model drawers; the shell supplies the leg's intro sentence,
 * the `gap-2` between cards, and Cancel/Save.
 */
export function VoiceDrawer({
  form,
  options,
  platform,
}: {
  form: UseFormReturn<AssistantFormValues>;
  options: VoiceAiOptionsResponse | undefined;
  /** The call-type platform (`provider` field) — LiveKit drives only some TTS providers. */
  platform: string;
}) {
  const allowedVoiceProviders = options?.provider_capabilities?.[platform]?.voice_providers;
  const voiceProviders = allowedVoiceProviders
    ? options?.voice_providers?.filter((p) => allowedVoiceProviders.includes(p.provider))
    : options?.voice_providers;
  const voiceId = form.watch("voice_id");
  const voiceProviderField = form.watch("voice_provider");
  const voiceModel = form.watch("voice_model");

  // Older configs carry no voice_provider — the bundled catalog (all Vapi)
  // supplies it for display until a save persists the field.
  const voiceProvider = voiceProviderField || (providerOf(options?.voices, voiceId) ?? "");
  // Providers with sample clips get the searchable voice picker; the rest
  // are ids pasted in or picked from the library dialog.
  const hasVoicePicker = voiceProvider === "" || PREVIEWABLE_VOICE_PROVIDERS.has(voiceProvider);
  // §4.1 — Vapi-bundled voices have no configurable fallback chain. An
  // empty provider means a legacy assistant on the bundled voices.
  const usesBundledVoices = voiceProvider === "" || voiceProvider === "vapi";

  const applyResets = (resets: Partial<AssistantFormValues>) => {
    for (const [key, value] of Object.entries(resets)) {
      // Partial<AssistantFormValues> guarantees key/value agree; TS can't see it here.
      form.setValue(key as keyof AssistantFormValues, value as never, { shouldDirty: true });
    }
  };

  // One pick writes provider + model. §4.1 — a provider switch first clears
  // the provider-specific fields; the voice id belongs to the old provider,
  // so it clears with them, and the chosen model lands on top.
  const handlePick = (next: { provider: string; model: string }) => {
    if (next.provider !== voiceProvider) {
      form.setValue("voice_provider", next.provider, { shouldDirty: true });
      applyResets(voiceProviderSpecificResets());
      form.setValue("voice_id", "", { shouldDirty: true });
    }
    if (next.model !== form.getValues("voice_model")) {
      form.setValue("voice_model", next.model, { shouldDirty: true });
    }
  };

  return (
    <>
      <SettingCard
        icon={<IconSignal02 />}
        title="Voice model"
        description="Provider and model that speak the assistant's replies."
      >
        <ProviderModelCombobox
          kind="voice"
          ariaLabel="Voice model"
          providers={voiceProviders}
          isLoading={options === undefined}
          provider={voiceProvider}
          model={voiceModel}
          onChange={handlePick}
          className={drawerControlClass}
        />
      </SettingCard>

      <SettingCard
        icon={<IconPlay />}
        title="Voice"
        description="The voice itself — tap the disc to hear a sample."
      >
        {hasVoicePicker ? (
          <VoiceCombobox
            provider={voiceProvider}
            voiceId={voiceId}
            allowedProviders={allowedVoiceProviders}
            className="rounded-xl"
            onSelect={(voice) => {
              if (voice.provider !== voiceProvider) {
                form.setValue("voice_provider", voice.provider, { shouldDirty: true });
                applyResets(voiceProviderSpecificResets());
              }
              form.setValue("voice_id", voice.id, { shouldDirty: true });
              // After the resets, so the voice's own model wins.
              form.setValue("voice_model", voice.model ?? "", { shouldDirty: true });
            }}
          />
        ) : (
          <FormField
            control={form.control}
            name="voice_id"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <Input
                    {...field}
                    placeholder="Voice id"
                    autoComplete="off"
                    aria-label="Voice id"
                    className={drawerControlClass}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
      </SettingCard>

      <SettingCard
        icon={<IconTranslate01 />}
        title="Language"
        description="BCP-47 code the voice speaks, for multilingual voices."
      >
        <LanguageSelect control={form.control} name="voice_language" ariaLabel="Voice language" />
      </SettingCard>

      <SettingCard
        icon={<IconClockStopwatch />}
        title="Speed"
        description="Playback rate of the synthesized speech. 1 is the voice's natural pace."
      >
        <SliderField
          control={form.control}
          name="voice_speed"
          min={0.25}
          max={2}
          step={0.05}
          minLabel="Slower"
          maxLabel="Faster"
        />
      </SettingCard>

      <SettingCard
        icon={<IconTool01 />}
        title="Background sound"
        description="Ambience played behind the assistant's voice."
      >
        <FormField
          control={form.control}
          name="background_sound"
          render={({ field }) => (
            <FormItem>
              <SegmentedControl
                value={field.value}
                onValueChange={field.onChange}
                options={BACKGROUND_SOUNDS}
                size="md"
                className={drawerSegmentedClass}
                ariaLabel="Background sound"
              />
              <FormMessage />
            </FormItem>
          )}
        />
      </SettingCard>

      <DisclosureSection title="Advanced" className={drawerDisclosureClass}>
        <SwitchRow
          control={form.control}
          name="voice_caching_enabled"
          label="Cache synthesized audio"
          description="Reuses audio for repeated phrases — faster and cheaper."
        />
        <JsonField
          control={form.control}
          name="voice_options_json"
          label="Voice options (JSON)"
          hint="Provider-specific synthesis settings, passed through as-is."
        />
        {usesBundledVoices ? (
          <p className="text-xs text-label-tertiary">Auto-fallback is always on for Vapi voices.</p>
        ) : (
          <VoiceFallbackRows form={form} />
        )}
      </DisclosureSection>
    </>
  );
}
