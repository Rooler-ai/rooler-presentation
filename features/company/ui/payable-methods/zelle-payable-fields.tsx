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
import { PhoneField } from "@/shared/ui/components/phone-field";

import type { ZellePayableFormValues } from "../../lib/payable-method-form.schema";
import { RequiredSuffix } from "./payable-method-dialog-shell";

type ZellePayableFieldsProps = {
  control: Control<ZellePayableFormValues>;
  isSaving: boolean;
  dialogHintId: string;
};

export const ZellePayableFields = ({
  control,
  isSaving,
  dialogHintId,
}: ZellePayableFieldsProps) => {
  return (
    <>
      <FormField
        control={control}
        name="email"
        render={({ field }) => (
          <FormItem>
            <FormLabel htmlFor="payable-zelle-email">
              Email
              <RequiredSuffix />
            </FormLabel>
            <FormControl>
              <Input
                {...field}
                id="payable-zelle-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                disabled={isSaving}
                placeholder="name@example.com"
                aria-describedby={dialogHintId}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="phone_number"
        render={({ field }) => (
          <FormItem>
            <FormLabel htmlFor="payable-zelle-phone">
              Phone number
              <RequiredSuffix />
            </FormLabel>
            <FormControl>
              <PhoneField
                {...field}
                id="payable-zelle-phone"
                disabled={isSaving}
                placeholder="+1 …"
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
