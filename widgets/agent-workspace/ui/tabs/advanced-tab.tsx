"use client";

import type { UseFormReturn } from "react-hook-form";

import { useVoiceAiOptionsQuery } from "@/entities/voice-assistant";

import {
  PROVIDERS,
  VOICEMAIL_DETECTION,
  type AssistantFormValues,
  type VoiceAssistantDetail,
} from "@/features/voice-assistants";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Textarea } from "@/shared/ui/components/textarea";

import { SectionCard } from "../workspace-cards";
import { KeypadSection } from "./advanced/keypad-section";
import { MessagingSection } from "./advanced/messaging-section";
import { ProviderConfigSection } from "./advanced/provider-config-section";
import { RecordingSection } from "./advanced/recording-section";

const controlClass = "h-9 rounded-[10px] border-line bg-surface shadow-none";
const labelClass = "text-xs font-medium text-label-secondary";

/** Every §4 pipeline knob the Assistant tab's cards don't cover, in pipeline order. */
export function AdvancedTab({
  form,
  assistant,
}: {
  form: UseFormReturn<AssistantFormValues>;
  /** `null` while creating — the provider card is server-owned, so it's hidden. */
  assistant: VoiceAssistantDetail | null;
}) {
  const platform = form.watch("provider");
  return (
    <div className="flex flex-col gap-4">
      <SectionCard
        title="Call control"
        description="When and how the assistant ends the call on its own."
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormField
            control={form.control}
            name="max_duration_seconds"
            render={({ field }) => (
              <FormItem>
                <FormLabel className={labelClass}>Max duration (seconds)</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="number"
                    inputMode="numeric"
                    placeholder="600"
                    autoComplete="off"
                    className={controlClass}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="end_call_message"
            render={({ field }) => (
              <FormItem>
                <FormLabel className={labelClass}>End-call message</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    placeholder="Thanks — safe travels."
                    autoComplete="off"
                    className={controlClass}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="end_call_phrases_csv"
            render={({ field }) => (
              <FormItem className="md:col-span-2">
                <FormLabel className={labelClass}>End-call phrases</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    placeholder="goodbye, bye, thanks"
                    autoComplete="off"
                    className={controlClass}
                  />
                </FormControl>
                <p className="text-xs text-label-tertiary">
                  Comma-separated — the assistant hangs up when it hears any of these.
                </p>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </SectionCard>

      <SectionCard title="Voicemail" description="What happens when a machine picks up.">
        <div className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="voicemail_detection"
            render={({ field }) => (
              <FormItem className="max-w-xs">
                <FormLabel className={labelClass}>Detection provider</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className={controlClass}>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {VOICEMAIL_DETECTION.map((o) => (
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
          <FormField
            control={form.control}
            name="voicemail_message"
            render={({ field }) => (
              <FormItem>
                <FormLabel className={labelClass}>Message left on voicemail</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    rows={3}
                    placeholder="Hi, this is Rooler dispatch — please call us back at your convenience."
                    className="resize-y rounded-[10px] border-line bg-surface-secondary shadow-none"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </SectionCard>

      <KeypadSection form={form} />

      <RecordingSection form={form} />

      <MessagingSection form={form} />

      <SectionCard
        title={assistant ? "Details" : "Platform"}
        description={
          assistant
            ? "Server-owned facts about this assistant."
            : "Which platform runs this assistant. Chosen once — it cannot be changed after creation."
        }
      >
        <div className="flex flex-col gap-4">
          <PlatformCapabilityNote platform={platform} />
          {/* `provider` is create-only on the wire (VoiceAssistantUpdate has no such
              field) and the rail already labels every assistant with it, so an
              existing one gets no control here — only the create form does. */}
          {assistant ? null : (
            <FormField
              control={form.control}
              name="provider"
              render={({ field }) => (
                <FormItem className="max-w-xs">
                  <FormLabel className={labelClass}>Platform</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className={controlClass}>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {PROVIDERS.map((o) => (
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
          )}

          {/* Server-owned facts — only meaningful once the assistant exists. */}
          {assistant ? (
            <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <MetaRow
                label="Scope"
                value={assistant.is_global ? "Global template" : "Organization"}
              />
              <MetaRow label="Status" value={assistant.is_active ? "Active" : "Inactive"} />
              <MetaRow
                label="Provider assistant ID"
                value={assistant.provider_assistant_id || "— (transient)"}
                mono
              />
            </dl>
          ) : null}
        </div>
      </SectionCard>

      <ProviderConfigSection form={form} />
    </div>
  );
}

function MetaRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-1.5 last:border-b-0">
      <dt className="shrink-0 text-xs text-label-secondary">{label}</dt>
      <dd className={mono ? "truncate font-mono text-xs text-label" : "truncate text-label"}>
        {value}
      </dd>
    </div>
  );
}

/**
 * LiveKit runs a subset of the assistant config; the rest is simply not
 * sent on publish. Say so next to the switch, from the catalog's own
 * capability list, so a setting that "didn't stick" isn't a mystery.
 */
function PlatformCapabilityNote({ platform }: { platform: string }) {
  const { data: options } = useVoiceAiOptionsQuery();
  const caps = options?.provider_capabilities?.[platform];
  const all = options?.provider_capabilities?.vapi?.supported ?? [];
  if (!caps || platform === "vapi") return null;
  const ignored = all.filter((f) => !caps.supported.includes(f));
  return (
    <p className="text-xs leading-relaxed text-label-tertiary">
      {caps.notes ?? "This platform supports a subset of the settings."}{" "}
      {ignored.length ? (
        <>
          Not applied on {platform}:{" "}
          <span className="text-label-secondary">{ignored.join(", ").replace(/_/g, " ")}</span>.
        </>
      ) : null}
    </p>
  );
}
