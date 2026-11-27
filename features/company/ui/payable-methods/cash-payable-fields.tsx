"use client";

import type { Control } from "react-hook-form";

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Switch } from "@/shared/ui/components/switch";

import type { CashPayableFormValues } from "../../lib/payable-method-form.schema";
import { RequiredSuffix } from "./payable-method-dialog-shell";

type CashPayableFieldsProps = {
  control: Control<CashPayableFormValues>;
  isSaving: boolean;
  dialogHintId: string;
};

export const CashPayableFields = ({ control, isSaving, dialogHintId }: CashPayableFieldsProps) => {
  return (
    <FormField
      control={control}
      name="enabled"
      render={({ field }) => (
        <FormItem className="flex items-center justify-between gap-4 rounded-lg border border-border/60 p-4">
          <div className="min-w-0 space-y-0.5">
            <FormLabel htmlFor="payable-cash-enabled" className="text-sm">
              Cash enabled
              <RequiredSuffix />
            </FormLabel>
            <FormDescription className="text-xs">
              When on, Cash is offered as a payable option. Turn off and Save to remove configured
              Cash.
            </FormDescription>
          </div>
          <FormControl>
            <Switch
              id="payable-cash-enabled"
              size="sm"
              checked={Boolean(field.value)}
              disabled={isSaving}
              aria-required="true"
              aria-describedby={dialogHintId}
              onCheckedChange={(checked) => field.onChange(Boolean(checked))}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};
