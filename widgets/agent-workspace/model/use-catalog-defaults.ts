"use client";

import { useEffect } from "react";
import type { UseFormReturn } from "react-hook-form";

import type { VoiceAiOptionsResponse } from "@/entities/voice-assistant";
import type { AssistantFormValues } from "@/features/voice-assistants";

/**
 * Adopts the catalog's first entry for a leg the assistant hasn't set. The
 * backend's own default sits first in each list, which is what makes "first
 * entry" the right default.
 *
 * This has to live at PAGE level, not inside the pickers: they now sit in
 * drawers, so their mount-time effect only fired once you opened one — the
 * cards read "Not set" until then, and a brand-new assistant could be
 * published with no model at all.
 *
 * It keys off `seededUuid` — the draft's "I now hold THIS assistant's values"
 * signal — rather than watching the fields. Re-seeding replaces the whole form
 * state, and a watched value read across that boundary is a race: switching
 * back to an assistant with empty legs left the cards blank until a reload.
 * Reading through `getValues` at seed time asks the form what it actually
 * holds, once, at the only moment that matters.
 *
 * `shouldDirty: false` throughout: adopting a default must never make a
 * pristine draft look edited, or the header would offer to publish a change
 * the user never made.
 */
export function useCatalogDefaults(
  form: UseFormReturn<AssistantFormValues>,
  options: VoiceAiOptionsResponse | undefined,
  /** `null` while the draft is still empty (creating a new assistant). */
  seededUuid: string | null,
) {
  const firstModel = options?.models?.[0];
  const firstVoice = options?.voices?.[0];

  useEffect(() => {
    if (!firstModel) return;
    if (form.getValues("model")) return;
    form.setValue("model", firstModel.id, { shouldDirty: false });
    form.setValue("model_provider", firstModel.model_provider ?? "", { shouldDirty: false });
  }, [seededUuid, firstModel, form]);

  useEffect(() => {
    if (!firstVoice) return;
    const provider = form.getValues("voice_provider");
    // Only the bundled Vapi voices come from this catalog; defaulting one under
    // another provider would write a Vapi id against, say, 11labs.
    if (provider !== "" && provider !== "vapi") return;
    if (form.getValues("voice_id")) return;
    form.setValue("voice_id", firstVoice.id, { shouldDirty: false });
  }, [seededUuid, firstVoice, form]);
}
