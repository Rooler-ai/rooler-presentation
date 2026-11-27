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

import type { AchPayableFormValues } from "../../lib/payable-method-form.schema";
import { RequiredSuffix } from "./payable-method-dialog-shell";

type AchPayableFieldsProps = {
  control: Control<AchPayableFormValues>;
  isSaving: boolean;
  dialogHintId: string;
};

export const AchPayableFields = ({ control, isSaving, dialogHintId }: AchPayableFieldsProps) => {
  return (
    <>
      <FormField
        control={control}
        name="routing_number"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              Routing number
              <RequiredSuffix />
            </FormLabel>
            <FormControl>
              <Input
                {...field}
                autoComplete="off"
                disabled={isSaving}
                aria-required="true"
                aria-describedby={dialogHintId}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="account_number"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              Account number
              <RequiredSuffix />
            </FormLabel>
            <FormControl>
              <Input
                {...field}
                autoComplete="off"
                disabled={isSaving}
                aria-required="true"
                aria-describedby={dialogHintId}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
};
