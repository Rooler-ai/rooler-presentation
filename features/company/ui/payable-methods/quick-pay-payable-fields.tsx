"use client";

import type { Control } from "react-hook-form";

import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";

import type { QuickPayPayableFormValues } from "../../lib/payable-method-form.schema";
import { RequiredSuffix } from "./payable-method-dialog-shell";

type QuickPayPayableFieldsProps = {
  control: Control<QuickPayPayableFormValues>;
  isSaving: boolean;
  dialogHintId: string;
};

export const QuickPayPayableFields = ({
  control,
  isSaving,
  dialogHintId,
}: QuickPayPayableFieldsProps) => {
  return (
    <FormField
      control={control}
      name="instructions"
      render={({ field }) => (
        <FormItem>
          <FormLabel htmlFor="payable-quickpay-instructions">
            QuickPay
            <RequiredSuffix />
          </FormLabel>
          <FormControl>
            <Input
              {...field}
              id="payable-quickpay-instructions"
              autoComplete="off"
              disabled={isSaving}
              placeholder="QuickPay instructions or ID"
              aria-required="true"
              aria-describedby={dialogHintId}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};
