"use client";

import { useEffect, useRef, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  assistantDefaultValues,
  assistantFormSchema,
  assistantFormValuesToCreate,
  assistantFormValuesToUpdate,
  assistantValuesFromApi,
  assistantValuesFromEcho,
  droppedOnPublish,
  FALLBACK_CAPABILITIES,
  missingVoiceProblem,
  platformPipelineProblem,
  useCreateAssistantMutation,
  useUpdateAssistantMutation,
  type AssistantFormValues,
  type AssistantSettingsRead,
  type VoiceAssistantDetail,
  type VoiceAssistantRead,
} from "@/features/voice-assistants";
import { useVoiceAiOptionsQuery } from "@/entities/voice-assistant";
import { getErrorMessage } from "@/shared/lib/errors";
import { showErrorToast, showSuccessToast } from "@/shared/ui";

export interface AssistantDraft {
  form: ReturnType<typeof useForm<AssistantFormValues>>;
  /**
   * Which assistant the form currently holds values for; `null` while creating.
   * The detail query can hand back a *different* assistant a render before the
   * reset effect runs (instantly, when its detail is already cached), so
   * callers must confirm this matches the assistant they're about to act on
   * before trusting `isDirty` — otherwise one assistant's edits guard another's
   * navigation.
   */
  seededUuid: string | null;
  /** Unsaved edits are staged locally; this is what the commit button sends. */
  isDirty: boolean;
  isSubmitting: boolean;
  /** Creates when there's no assistant yet, otherwise publishes the edits. */
  submit: () => void;
  discard: () => void;
}

export interface UseAssistantDraftOptions {
  /** Fired after a create succeeds, with the server's record. */
  onCreated?: (created: VoiceAssistantRead) => void;
}

const humanize = (key: string) => key.replace(/_/g, " ");

/**
 * The workspace pane is one react-hook-form over `assistantFormSchema` — the
 * same schema and mappers for creating and for editing, so there is exactly one
 * field list in the app and it can't drift against itself.
 *
 * Edits stage locally rather than autosaving: a voice assistant's prompt and
 * its model/voice pairing are edited together, and pushing each keystroke would
 * leave callers mid-edit talking to a half-changed script. `isDirty` drives the
 * header's Published → Publish swap.
 */
export function useAssistantDraft(
  assistant: VoiceAssistantDetail | undefined,
  /** The detail's `/settings` sibling; the two together are one form. */
  settings: AssistantSettingsRead | undefined,
  { onCreated }: UseAssistantDraftOptions = {},
): AssistantDraft {
  const createMutation = useCreateAssistantMutation();
  const updateMutation = useUpdateAssistantMutation();
  // Per-platform field support — the payload is trimmed to what the chosen
  // platform stores, otherwise LiveKit answers 422 for every Vapi-only knob.
  const { data: options } = useVoiceAiOptionsQuery();
  const capabilitiesFor = (platform: string) =>
    options?.provider_capabilities?.[platform] ?? FALLBACK_CAPABILITIES[platform];

  const form = useForm<AssistantFormValues>({
    resolver: zodResolver(assistantFormSchema) as unknown as Resolver<AssistantFormValues>,
    defaultValues: assistant
      ? assistantValuesFromApi(assistant, settings)
      : assistantDefaultValues(),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const [seededUuid, setSeededUuid] = useState<string | null>(null);
  // Mirrors `seededUuid` for the effect below without making it a dependency —
  // the effect must run on a new `assistant` object, not on our own state.
  const seededRef = useRef<string | null>(null);

  // Re-seed when the rail switches assistants. A refetch of the SAME assistant
  // (cache seeded from a publish, a reconnect, a remount past staleTime) must
  // not throw away what the user is typing: pristine fields adopt the server's
  // values, dirty ones keep the draft. Without `keepDirtyValues` every new
  // detail object wiped the whole form, which is how a prompt edit vanished
  // the moment anything else made the server hand back a new record.
  useEffect(() => {
    if (!assistant || !settings) return;
    const next = assistantValuesFromApi(assistant, settings);
    if (seededRef.current === assistant.uuid) {
      form.reset(next, { keepDirtyValues: true });
      return;
    }
    form.reset(next);
    seededRef.current = assistant.uuid;
    setSeededUuid(assistant.uuid);
  }, [assistant, settings, form]);

  const submit = form.handleSubmit(async (values) => {
    const capabilities = capabilitiesFor(values.provider);
    // Trimming covers fields the platform ignores; a value it can't run
    // (a Vapi voice on LiveKit) needs the user, not a silent drop.
    const problem = platformPipelineProblem(values, capabilities) ?? missingVoiceProblem(values);
    if (problem) {
      showErrorToast(problem);
      return;
    }
    try {
      if (assistant) {
        const saved = await updateMutation.mutateAsync({
          uuid: assistant.uuid,
          data: assistantFormValuesToUpdate(values, capabilities),
        });
        // Seed from the server's echo, not from what we sent: a 2xx is not
        // proof the server kept every field, and the header must only read
        // "Published" for values that actually persisted.
        form.reset(assistantValuesFromEcho(saved));
        const dropped = droppedOnPublish(values, saved, capabilities);
        if (dropped.length) {
          showErrorToast(
            `Published, but the server did not keep: ${dropped.map(humanize).join(", ")}`,
          );
        } else {
          showSuccessToast("Assistant published");
        }
        return;
      }

      const created = await createMutation.mutateAsync(
        assistantFormValuesToCreate(values, capabilities),
      );
      // Reset before navigating so the unsaved-changes guard doesn't fire on
      // the way to the new assistant's own route.
      form.reset(values);
      showSuccessToast("Assistant created");
      onCreated?.(created);
    } catch (error) {
      showErrorToast(getErrorMessage(error) || "Failed to save assistant");
    }
  });

  const discard = () => {
    form.reset(assistant ? assistantValuesFromApi(assistant, settings) : assistantDefaultValues());
  };

  return {
    form,
    seededUuid,
    isDirty: form.formState.isDirty,
    isSubmitting:
      createMutation.isPending || updateMutation.isPending || form.formState.isSubmitting,
    submit: () => void submit(),
    discard,
  };
}
