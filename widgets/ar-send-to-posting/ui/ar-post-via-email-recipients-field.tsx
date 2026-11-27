"use client";

import type { Control } from "react-hook-form";

import MultipleSelector, { type Option } from "@/shared/ui/components/multiselect";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import type { ArPostViaEmailFormValues } from "@/shared/schemas";
import {
  emailsToRecipientOptions,
  recipientOptionsToEmails,
} from "../lib/ar-post-via-email-recipient-options";

export interface ArPostViaEmailRecipientsFieldProps {
  control: Control<ArPostViaEmailFormValues>;
  name: "to" | "cc";
  label: string;
  required?: boolean;
  placeholder: string;
  inputId: string;
  contactOptions: Option[];
  isLoadingContacts?: boolean;
  disabled?: boolean;
}

export function ArPostViaEmailRecipientsField({
  control,
  name,
  label,
  required = false,
  placeholder,
  inputId,
  contactOptions,
  isLoadingContacts = false,
  disabled = false,
}: ArPostViaEmailRecipientsFieldProps) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        // MultipleSelector renders a hidden dummy CommandItem when
        // selectFirstItem={false}, which inflates cmdk's filtered count and
        // suppresses emptyIndicator. Drop the workaround once no contacts
        // remain to pick so the empty state can actually render.
        const hasSelectableContacts =
          isLoadingContacts ||
          (contactOptions.length > 0 &&
            field.value.length < contactOptions.length);

        return (
          <FormItem className="min-w-0">
            <FormLabel>
              {label}
              {required ? <span className="text-destructive"> *</span> : null}
            </FormLabel>
            <FormControl>
              <MultipleSelector
                value={emailsToRecipientOptions(field.value)}
                onChange={(options) =>
                  field.onChange(recipientOptionsToEmails(options))
                }
                options={contactOptions}
                creatable
                selectFirstItem={!hasSelectableContacts}
                hidePlaceholderWhenSelected
                disabled={disabled}
                placeholder={placeholder}
                emptyIndicator={
                  isLoadingContacts ? (
                    <p className="flex items-center justify-center gap-2 py-2 text-sm text-muted-foreground">
                      <Spinner className="size-4" />
                      Loading contacts…
                    </p>
                  ) : (
                    <p className="py-2 text-center text-sm text-muted-foreground">
                      No contacts found
                    </p>
                  )
                }
                inputProps={{
                  id: inputId,
                  "aria-invalid": fieldState.invalid || undefined,
                }}
                commandProps={{
                  label: label,
                }}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}
