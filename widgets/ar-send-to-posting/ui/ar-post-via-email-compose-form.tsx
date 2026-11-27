"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import type { EmailGrant } from "@/entities/email";
import type { ArBatchPostViaEmailBody } from "@/shared/api/generated/models";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { arPostViaEmailComposeFormSchema, type ArPostViaEmailFormValues } from "@/shared/schemas";

import { arPostViaEmailFormValuesToRequest } from "../lib/ar-post-via-email-form-mapper";
import { useArFactorEmailContactsQuery } from "../lib/use-ar-factor-email-contacts-query";
import { useArPostViaEmailTemplatePrefill } from "../lib/use-ar-post-via-email-template-prefill";
import { ArPostViaEmailBodyEditor } from "./ar-post-via-email-body-editor";
import { ArPostViaEmailRecipientsField } from "./ar-post-via-email-recipients-field";

export type { ArPostViaEmailFormValues };

const getDefaultValues = (activeGrants: EmailGrant[]): ArPostViaEmailFormValues => ({
  grantUuid: activeGrants.length === 1 ? (activeGrants[0]?.uuid ?? "") : "",
  to: [],
  cc: [],
  subject: "",
  body: "",
});

export interface ArPostViaEmailComposeFormProps {
  batchUuid: string;
  factorUuid: string | null;
  activeGrants: EmailGrant[];
  /**
   * Dispatch the composed message. The caller owns the mutation: the same form
   * posts a whole batch (`/post-via-email`) and resends selected failed lines
   * (`/loads/resend-via-email`), which are different endpoints with different
   * bodies — this one only builds the shared subject/body/recipients part.
   */
  onSend: (body: ArBatchPostViaEmailBody) => Promise<unknown>;
  isPending: boolean;
  /**
   * Scope the template preview to these lines. The rendered `batch_load_count` /
   * `batch_total_amount` then describe only them, so the prefilled text states
   * the same figures the send will actually carry. Omit for a whole-batch post.
   */
  loadUuids?: string[];
  successMessage?: string;
  errorMessage?: string;
  onSent: (batchUuid: string) => void;
  onCancel: () => void;
}

export function ArPostViaEmailComposeForm({
  batchUuid,
  factorUuid,
  activeGrants,
  onSend,
  isPending,
  loadUuids,
  successMessage = "Email sent — posting started",
  errorMessage = "Failed to send email",
  onSent,
  onCancel,
}: ArPostViaEmailComposeFormProps) {
  const factorContactsQuery = useArFactorEmailContactsQuery(factorUuid);

  const form = useForm<ArPostViaEmailFormValues>({
    resolver: zodResolver(
      arPostViaEmailComposeFormSchema,
    ) as unknown as Resolver<ArPostViaEmailFormValues>,
    defaultValues: getDefaultValues(activeGrants),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  useArPostViaEmailTemplatePrefill(form, batchUuid, loadUuids);

  useEffect(() => {
    if (activeGrants.length === 1 && activeGrants[0]) {
      form.setValue("grantUuid", activeGrants[0].uuid);
    }
  }, [activeGrants, form]);

  const onSubmit = async (values: ArPostViaEmailFormValues) => {
    try {
      await onSend(arPostViaEmailFormValuesToRequest(values, activeGrants));
      toast.success(successMessage);
      onSent(batchUuid);
    } catch (error) {
      showErrorToast(getApiErrorMessage(error, errorMessage));
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="grantUuid"
              render={({ field }) => (
                <FormItem className="min-w-0">
                  <FormLabel>
                    From <span className="text-destructive">*</span>
                  </FormLabel>
                  <Select
                    value={field.value || undefined}
                    onValueChange={field.onChange}
                    disabled={activeGrants.length === 0 || isPending}
                  >
                    <FormControl>
                      <SelectTrigger id="ar-post-email-from" className="w-full">
                        <SelectValue placeholder="Select sender" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {activeGrants.map((grant) => (
                        <SelectItem key={grant.uuid} value={grant.uuid}>
                          {grant.authenticated_email}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <ArPostViaEmailRecipientsField
              control={form.control}
              name="to"
              label="To"
              required
              placeholder="Add recipient…"
              inputId="ar-post-email-to"
              contactOptions={factorContactsQuery.contactOptions}
              isLoadingContacts={factorContactsQuery.isLoading}
              disabled={isPending}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <ArPostViaEmailRecipientsField
              control={form.control}
              name="cc"
              label="CC"
              placeholder="Add CC…"
              inputId="ar-post-email-cc"
              contactOptions={factorContactsQuery.contactOptions}
              isLoadingContacts={factorContactsQuery.isLoading}
              disabled={isPending}
            />

            <FormField
              control={form.control}
              name="subject"
              render={({ field }) => (
                <FormItem className="min-w-0">
                  <FormLabel>
                    Subject <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      id="ar-post-email-subject"
                      placeholder="Subject"
                      autoComplete="off"
                      disabled={isPending}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="body"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Message <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <ArPostViaEmailBodyEditor
                    value={field.value}
                    onChange={field.onChange}
                    disabled={isPending}
                    placeholder="Message"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <>
                <Spinner />
                Sending...
              </>
            ) : (
              "Send"
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
