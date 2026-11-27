"use client";

import { Plus, X } from "lucide-react";
import { useFieldArray, type UseFormReturn } from "react-hook-form";

import type { AssistantFormValues } from "@/features/voice-assistants";
import { Button } from "@/shared/ui/components/button";
import { FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";

import { controlClass, labelClass } from "./field-primitives";

function RowsHeader({ label, hint, onAdd }: { label: string; hint: string; onAdd: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className={labelClass}>{label}</p>
        <p className="text-xs text-label-tertiary">{hint}</p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onAdd}>
        <Plus strokeWidth={1.5} />
        Add fallback
      </Button>
    </div>
  );
}

/**
 * Ordered voice fallbacks — tried top-to-bottom when the primary voice fails.
 * Free-text refs on purpose: fallbacks routinely point at a different provider
 * than the primary, so the bundled-voices catalog can't feed a picker here.
 */
export function VoiceFallbackRows({ form }: { form: UseFormReturn<AssistantFormValues> }) {
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "voice_fallbacks",
  });

  return (
    <div className="flex flex-col gap-2">
      <RowsHeader
        label="Voice fallbacks"
        hint="Tried in order when the primary voice fails."
        onAdd={() => append({ voice_provider: "", voice_id: "", voice_model: null })}
      />
      {fields.map((row, index) => (
        <div key={row.id} className="flex items-start gap-2">
          <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-3">
            <FormField
              control={form.control}
              name={`voice_fallbacks.${index}.voice_provider`}
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="11labs"
                      autoComplete="off"
                      aria-label={`Fallback ${index + 1} voice provider`}
                      className={controlClass}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name={`voice_fallbacks.${index}.voice_id`}
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="voice id"
                      autoComplete="off"
                      aria-label={`Fallback ${index + 1} voice id`}
                      className={controlClass}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name={`voice_fallbacks.${index}.voice_model`}
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input
                      value={field.value ?? ""}
                      onChange={(e) => field.onChange(e.target.value || null)}
                      onBlur={field.onBlur}
                      name={field.name}
                      ref={field.ref}
                      placeholder="model (optional)"
                      autoComplete="off"
                      aria-label={`Fallback ${index + 1} voice model`}
                      className={controlClass}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="mt-0.5 shrink-0 text-label-tertiary"
            aria-label={`Remove voice fallback ${index + 1}`}
            onClick={() => remove(index)}
          >
            <X strokeWidth={1.5} />
          </Button>
        </div>
      ))}
    </div>
  );
}

/** Ordered transcriber fallbacks — same shape, transcriber leg. */
export function TranscriberFallbackRows({ form }: { form: UseFormReturn<AssistantFormValues> }) {
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "transcriber_fallbacks",
  });

  return (
    <div className="flex flex-col gap-2">
      <RowsHeader
        label="Transcriber fallbacks"
        hint="Tried in order when the primary transcriber fails."
        onAdd={() =>
          append({ transcriber_provider: "", transcriber_model: null, transcriber_language: null })
        }
      />
      {fields.map((row, index) => (
        <div key={row.id} className="flex items-start gap-2">
          <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-3">
            <FormField
              control={form.control}
              name={`transcriber_fallbacks.${index}.transcriber_provider`}
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="deepgram"
                      autoComplete="off"
                      aria-label={`Fallback ${index + 1} transcriber provider`}
                      className={controlClass}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name={`transcriber_fallbacks.${index}.transcriber_model`}
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input
                      value={field.value ?? ""}
                      onChange={(e) => field.onChange(e.target.value || null)}
                      onBlur={field.onBlur}
                      name={field.name}
                      ref={field.ref}
                      placeholder="model (optional)"
                      autoComplete="off"
                      aria-label={`Fallback ${index + 1} transcriber model`}
                      className={controlClass}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name={`transcriber_fallbacks.${index}.transcriber_language`}
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input
                      value={field.value ?? ""}
                      onChange={(e) => field.onChange(e.target.value || null)}
                      onBlur={field.onBlur}
                      name={field.name}
                      ref={field.ref}
                      placeholder="language (optional)"
                      autoComplete="off"
                      aria-label={`Fallback ${index + 1} transcriber language`}
                      className={controlClass}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="mt-0.5 shrink-0 text-label-tertiary"
            aria-label={`Remove transcriber fallback ${index + 1}`}
            onClick={() => remove(index)}
          >
            <X strokeWidth={1.5} />
          </Button>
        </div>
      ))}
    </div>
  );
}
