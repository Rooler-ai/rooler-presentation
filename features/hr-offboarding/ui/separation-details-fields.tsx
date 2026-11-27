"use client";

import type { UseFormReturn } from "react-hook-form";

import { DateField } from "@/shared/ui";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Textarea } from "@/shared/ui/components/textarea";

import {
  applyReasonPreset,
  reasonPreset,
  REHIRE_ELIGIBILITY_OPTIONS,
  SEPARATION_KIND_OPTIONS,
  type SeparationDetailValues,
} from "../model/separation";
import type { OffboardingReasonRead } from "../model/types";

/** Radix can't hold an empty value, so "not set" has a sentinel of its own. */
const NOT_SET = "__not_set__";

export interface SeparationDetailsFieldsProps {
  form: UseFormReturn<SeparationDetailValues>;
  /** The whole catalog: hidden reasons drop out unless the separation already uses one. */
  reasons: OffboardingReasonRead[];
  reasonsLoading?: boolean;
  reasonRequired?: boolean;
  /** Starting: picking a reason fills in its kind and re-hire. */
  presetFromReason?: boolean;
  /** Omit where the last working day isn't sent (completing). */
  effectiveOn?: { disabled?: boolean; hint: string };
}

/**
 * The separation's fields, shared by Start, the details edit and Complete, so
 * the three can't drift apart. Everything but the reason on Start is optional.
 */
export function SeparationDetailsFields({
  form,
  reasons,
  reasonsLoading,
  reasonRequired,
  presetFromReason,
  effectiveOn,
}: SeparationDetailsFieldsProps) {
  const currentReason = form.watch("reason_uuid");
  const rehire = form.watch("rehire_eligibility");
  const lastWorkingDay = form.watch("effective_on");
  const options = reasons.filter((r) => r.is_active || r.uuid === currentReason);

  const handleReasonChange = (uuid: string) => {
    if (presetFromReason) {
      const find = (id: string) => reasons.find((r) => r.uuid === id);
      const preset = applyReasonPreset(
        {
          separation_kind: form.getValues("separation_kind"),
          rehire_eligibility: form.getValues("rehire_eligibility"),
        },
        reasonPreset(find(form.getValues("reason_uuid"))),
        reasonPreset(find(uuid)),
      );
      form.setValue("separation_kind", preset.separation_kind);
      form.setValue("rehire_eligibility", preset.rehire_eligibility);
    }
    form.setValue("reason_uuid", uuid, { shouldValidate: form.formState.isSubmitted });
  };

  return (
    <div className="grid gap-4">
      {effectiveOn ? (
        <FormField
          control={form.control}
          name="effective_on"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Last working day</FormLabel>
              <FormControl>
                <DateField
                  value={field.value}
                  onChange={field.onChange}
                  disabled={effectiveOn.disabled}
                />
              </FormControl>
              <p className="text-xs text-label-secondary">{effectiveOn.hint}</p>
              <FormMessage />
            </FormItem>
          )}
        />
      ) : null}

      <FormField
        control={form.control}
        name="reason_uuid"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              Reason {reasonRequired ? <span className="text-destructive">*</span> : null}
            </FormLabel>
            <Select value={field.value || undefined} onValueChange={handleReasonChange}>
              <FormControl>
                <SelectTrigger disabled={reasonsLoading}>
                  <SelectValue
                    placeholder={reasonsLoading ? "Loading reasons…" : "Pick a reason"}
                  />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {options.map((reason) => (
                  <SelectItem key={reason.uuid} value={reason.uuid}>
                    {reason.name}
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
        name="reason_note"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Note about the reason</FormLabel>
            <FormControl>
              <Textarea {...field} rows={2} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <OptionField
          form={form}
          name="separation_kind"
          label="Kind"
          options={SEPARATION_KIND_OPTIONS}
        />
        <OptionField
          form={form}
          name="rehire_eligibility"
          label="Re-hire"
          options={REHIRE_ELIGIBILITY_OPTIONS}
        />
      </div>

      {rehire === "eligible_after" ? (
        <FormField
          control={form.control}
          name="eligible_after_on"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Can be re-hired from <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <DateField value={field.value} onChange={field.onChange} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      ) : null}

      <FormField
        control={form.control}
        name="last_day_worked"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Last day worked</FormLabel>
            <FormControl>
              <DateField
                value={field.value}
                onChange={field.onChange}
                max={lastWorkingDay || undefined}
              />
            </FormControl>
            <p className="text-xs text-label-secondary">
              The day the driver actually last worked. Can&apos;t be after the last working day.
            </p>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="separation_note"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Internal note</FormLabel>
            <FormControl>
              <Textarea {...field} rows={2} />
            </FormControl>
            <p className="text-xs text-label-secondary">The driver never sees this.</p>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}

function OptionField({
  form,
  name,
  label,
  options,
}: {
  form: UseFormReturn<SeparationDetailValues>;
  name: "separation_kind" | "rehire_eligibility";
  label: string;
  options: readonly { value: string; label: string }[];
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <Select
            value={field.value || NOT_SET}
            onValueChange={(value) => field.onChange(value === NOT_SET ? "" : value)}
          >
            <FormControl>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              <SelectItem value={NOT_SET}>Not set</SelectItem>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
