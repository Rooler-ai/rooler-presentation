"use client";

import type { Control } from "react-hook-form";

import { SPOKEN_LANGUAGES, type AssistantFormValues } from "@/features/voice-assistants";
import { FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

import { drawerControlClass } from "./setting-card";

/** Radix reserves the empty string, so "no explicit language" needs a stand-in. */
const PROVIDER_DEFAULT = "__provider_default__";

/**
 * The spoken language for a leg, picked by name instead of typed as a BCP-47
 * tag — nobody remembers whether Brazilian Portuguese is `pt-BR` or `pt_br`.
 *
 * A tag already on the assistant that is not in the curated list is appended as
 * its own option, so a locale set from elsewhere survives being looked at:
 * without it the trigger would read empty and the next save would clear it.
 */
export function LanguageSelect({
  control,
  name,
  ariaLabel,
}: {
  control: Control<AssistantFormValues>;
  name: "transcriber_language" | "voice_language";
  ariaLabel: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => {
        const current = field.value ?? "";
        const isKnown = SPOKEN_LANGUAGES.some((l) => l.value === current);
        const options = isKnown
          ? SPOKEN_LANGUAGES
          : [...SPOKEN_LANGUAGES, { value: current, label: current }];

        return (
          <FormItem>
            <Select
              value={current === "" ? PROVIDER_DEFAULT : current}
              onValueChange={(next) => field.onChange(next === PROVIDER_DEFAULT ? "" : next)}
            >
              <FormControl>
                <SelectTrigger className={drawerControlClass} aria-label={ariaLabel}>
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {options.map((o) => (
                  <SelectItem key={o.value} value={o.value === "" ? PROVIDER_DEFAULT : o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}
