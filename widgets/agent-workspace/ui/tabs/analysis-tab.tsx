"use client";

import type { UseFormReturn } from "react-hook-form";

import type { AssistantFormValues, VoiceAssistantDetail } from "@/features/voice-assistants";
import { FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Textarea } from "@/shared/ui/components/textarea";

import { SectionCard } from "../workspace-cards";

const textareaClass = "resize-y rounded-[10px] border-line bg-surface-secondary shadow-none";

/**
 * What the assistant is trying to achieve and how we judge whether it did.
 * The per-call verdicts these produce (`success_evaluation`, `extracted_data`)
 * can't be listed here yet — see the Logs tab notice.
 */
export function AnalysisTab({
  form,
  assistant,
}: {
  form: UseFormReturn<AssistantFormValues>;
  /** `null` while creating. */
  assistant: VoiceAssistantDetail | null;
}) {
  const extractionSchema = assistant?.extraction_schema;
  const hasSchema = Boolean(extractionSchema && Object.keys(extractionSchema).length > 0);

  return (
    <div className="flex flex-col gap-4">
      <SectionCard title="Goal" description="One line on what a successful call accomplishes.">
        <FormField
          control={form.control}
          name="goal"
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <Textarea
                  {...field}
                  rows={2}
                  placeholder="Confirm ETA and pickup address."
                  className={textareaClass}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </SectionCard>

      <SectionCard
        title="Success criteria"
        description="Evaluated against the transcript after each call finishes."
      >
        <FormField
          control={form.control}
          name="success_criteria"
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <Textarea
                  {...field}
                  rows={3}
                  placeholder="Driver confirmed ETA within 30 minutes of scheduled pickup."
                  className={textareaClass}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </SectionCard>

      <SectionCard
        title="Extraction schema"
        description="The structured fields pulled out of each call. Edited by the backend, read-only here."
      >
        {hasSchema ? (
          <pre className="max-h-80 overflow-auto rounded-[10px] border border-line bg-surface-secondary p-3 font-mono text-xs leading-relaxed text-label">
            {JSON.stringify(extractionSchema, null, 2)}
          </pre>
        ) : (
          <p className="rounded-[10px] border border-dashed border-line px-3 py-6 text-center text-sm text-label-secondary">
            {assistant
              ? "No extraction schema — calls return a summary only."
              : "Set up by the backend once the assistant exists."}
          </p>
        )}
      </SectionCard>
    </div>
  );
}
