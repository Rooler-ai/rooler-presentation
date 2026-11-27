"use client";

import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CompanyField, showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { PhoneField } from "@/shared/ui/components/phone-field";
import { Switch } from "@/shared/ui/components/switch";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/shared/ui/components/sheet";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { getErrorMessage } from "@/shared/lib/errors";

import { unwrapProviderError } from "@/entities/voice-assistant";

import { ORGANIZATION_OWNER_LABEL } from "../model/line-owner";
import {
  importTwilioNumberDefaults,
  importTwilioNumberSchema,
  importTwilioNumberToRequest,
  type ImportTwilioNumberFormValues,
} from "../model/phone-number-form-schema";
import { useImportTwilioNumberMutation } from "../hooks/use-phone-number-mutations";

export interface ImportTwilioNumberPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ImportTwilioNumberPanel({ isOpen, onClose }: ImportTwilioNumberPanelProps) {
  const importMutation = useImportTwilioNumberMutation();
  const canCreate = useCan(PERMISSIONS.VOICE_CREATE);
  const form = useForm<ImportTwilioNumberFormValues>({
    resolver: zodResolver(
      importTwilioNumberSchema,
    ) as unknown as Resolver<ImportTwilioNumberFormValues>,
    defaultValues: importTwilioNumberDefaults(),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const isBusy = importMutation.isPending || form.formState.isSubmitting;

  const handleSubmit = async (values: ImportTwilioNumberFormValues) => {
    try {
      await importMutation.mutateAsync(importTwilioNumberToRequest(values));
      showSuccessToast("Number imported");
      form.reset();
      onClose();
    } catch (error) {
      const raw = getErrorMessage(error);
      const unwrapped = unwrapProviderError(raw);
      if (/existing phone number/i.test(unwrapped)) {
        showErrorToast(
          "This number is already registered in VAPI. Ask an admin to reclaim it or remove it from VAPI first.",
        );
      } else if (unwrapped && unwrapped !== raw) {
        // A provider dump — only its own message is readable.
        showErrorToast(unwrapped);
      } else {
        // The backend's sentence (e.g. 403 "You do not have access to this company").
        showApiErrorToast(error, "Failed to import number");
      }
    }
  };

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="!max-w-md overflow-y-auto">
        <SheetHeader className="mt-6">
          <SheetTitle>Import Twilio number</SheetTitle>
          <SheetDescription>
            Bring a number from your own Twilio account into VAPI. The auth token is stored
            encrypted and never returned by the API.
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 py-4">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-6">
              <div className="space-y-4">
                <CompanyField
                  label="Owned by"
                  description="An organization line can be dialled from every company."
                  hideWhenSingle={false}
                  // Organization ("") stays the default even under one company;
                  // only a `?target_company=` link presets a company.
                  presetSingle={false}
                  allowNone
                  noneLabel={ORGANIZATION_OWNER_LABEL}
                />
                <FormField
                  control={form.control}
                  name="number"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Phone number <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <PhoneField {...field} placeholder="+15551234567" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Display name</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="HQ main line" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="twilio_account_sid"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Twilio Account SID <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="ACxxxxxxxx" autoComplete="off" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="twilio_auth_token"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Twilio Auth Token <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input {...field} type="password" autoComplete="off" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="set_default"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                      <div className="space-y-0.5">
                        <FormLabel className="text-sm">Set as default</FormLabel>
                        <p className="text-xs text-muted-foreground">
                          Make this the default dialing number for AI calls.
                        </p>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <Button type="button" variant="outline" onClick={onClose} disabled={isBusy}>
                  Cancel
                </Button>
                {canCreate ? (
                  <Button type="submit" disabled={isBusy}>
                    {isBusy ? "Importing…" : "Import number"}
                  </Button>
                ) : null}
              </div>
            </form>
          </Form>
        </div>
      </SheetContent>
    </Sheet>
  );
}
