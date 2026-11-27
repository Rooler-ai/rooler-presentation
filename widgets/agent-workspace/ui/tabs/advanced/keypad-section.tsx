"use client";

import type { UseFormReturn } from "react-hook-form";

import type { AssistantFormValues, KeypadDelimiter } from "@/features/voice-assistants";
import { cn } from "@/shared/lib/cn";
import { FormField, FormItem, FormLabel, FormMessage } from "@/shared/ui/components/form";

import { SectionCard } from "../../workspace-cards";
import { labelClass, SwitchRow, TextField } from "./field-primitives";

const DELIMITERS: KeypadDelimiter[] = ["#", "*"];

export function KeypadSection({ form }: { form: UseFormReturn<AssistantFormValues> }) {
  const enabled = form.watch("keypad_input_enabled");

  return (
    <SectionCard
      title="Keypad input"
      description="Lets callers answer with DTMF digits instead of speech."
    >
      <div className="flex flex-col gap-4">
        <SwitchRow
          control={form.control}
          name="keypad_input_enabled"
          label="Accept keypad input"
          description="Digits pressed during the call are captured and sent to the model."
        />
        {enabled ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <TextField
              control={form.control}
              name="keypad_input_timeout_seconds"
              label="Input timeout (seconds)"
              type="number"
              inputMode="numeric"
              placeholder="5"
              hint="Digits are processed after this much keypad silence."
            />
            <FormField
              control={form.control}
              name="keypad_input_delimiters"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={labelClass}>Submit keys</FormLabel>
                  <div className="flex items-center gap-2">
                    {DELIMITERS.map((d) => {
                      const active = field.value.includes(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            field.onChange(
                              active ? field.value.filter((x) => x !== d) : [...field.value, d],
                            )
                          }
                          className={cn(
                            "flex h-9 w-12 items-center justify-center rounded-[10px] border font-mono text-sm transition-colors",
                            active
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-line bg-surface text-label-secondary hover:bg-surface-secondary",
                          )}
                        >
                          {d}
                        </button>
                      );
                    })}
                  </div>
                  {field.value.length === 0 ? (
                    <p className="text-xs text-label-tertiary">
                      No submit key — digits are processed on timeout only.
                    </p>
                  ) : (
                    <p className="text-xs text-label-tertiary">
                      Pressing a highlighted key submits the digits immediately.
                    </p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        ) : null}
      </div>
    </SectionCard>
  );
}
