"use client";

import type { UseFormReturn } from "react-hook-form";

import type { EditIssueDetailFormValues } from "@/shared/schemas";
import { FloatingLabel } from "@/shared/ui";
import {
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
} from "@/shared/ui/floating-label-field";
import { FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { cn } from "@/shared/lib/cn";

import { hasDraftPin, IssueLocationPicker } from "../../issue-location-picker";

/**
 * Edit-mode chrome around {@link IssueLocationPicker}: the page's floating-label
 * canon, plus the both-or-neither error. The label floats on a stored pin as
 * well as a freshly picked one, since the picker now shows the coordinates for
 * the former.
 *
 * Hosted by `IssueLocationSection`, directly under the map, so the marker moves as
 * the operator picks an address. It no longer sits in an `EditCardShell`, so
 * that shell's hint line ("Search an address to drop the pin…") is rendered by
 * the map section above this field.
 */
export function IssuePinField({ form }: { form: UseFormReturn<EditIssueDetailFormValues> }) {
  return (
    <FormField
      control={form.control}
      name="latitude"
      render={({ field }) => {
        const longitude = form.getValues("longitude");
        const hasPin = hasDraftPin(field.value, longitude);
        return (
          <FormItem className="group relative min-w-0 flex-1">
            <FloatingLabel floated={hasPin} floatOnFocus={false}>
              Issue location
            </FloatingLabel>
            <FormControl>
              <IssueLocationPicker
                latitude={field.value}
                longitude={longitude}
                onChange={(next) => {
                  field.onChange(next.latitude);
                  form.setValue("longitude", next.longitude, { shouldDirty: true });
                }}
                className={cn(floatingFieldInputClassName, hasPin && floatingFieldFloatedPadding)}
              />
            </FormControl>
            {/* One search box, two schema paths: the both-or-neither refine
                lands on whichever half is missing, and longitude has no control
                of its own to sit under. `FormMessage` prefers the field's own
                (latitude) error and falls back to these children, so either
                path is still shown to the operator. */}
            <FormMessage>{form.formState.errors.longitude?.message}</FormMessage>
          </FormItem>
        );
      }}
    />
  );
}
