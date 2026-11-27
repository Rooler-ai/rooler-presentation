"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";

import type { ContractRequestRead } from "@/shared/api/generated/models";
import { httpStatusOf } from "@/shared/lib/monitoring";
import { useScopeKey } from "@/shared/tenancy";
import { FormModal, FormModalFooter, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Textarea } from "@/shared/ui/components/textarea";

import {
  invalidateContractRequests,
  useDeclineContractRequestMutation,
} from "../hooks/use-contract-request-mutations";
import {
  declineContractRequestSchema,
  toDeclinePayload,
  type DeclineContractRequestFormValues,
} from "../lib/approve-form";
import { CONTRACT_REQUEST_KIND_LABELS } from "../model/labels";

const FORM_ID = "decline-contract-request";

/** Decline a pending request with a note its author reads in their app. */
export function DeclineContractRequestDialog({
  request,
  onClose,
}: {
  request: ContractRequestRead;
  onClose: () => void;
}) {
  const mutation = useDeclineContractRequestMutation();
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const form = useForm<DeclineContractRequestFormValues>({
    resolver: zodResolver(declineContractRequestSchema),
    defaultValues: { decision_note: "" },
  });
  const isOwner = request.contract_kind === "owner";
  const who = (isOwner ? request.vendor?.name : request.driver?.name)?.trim();
  const audience = isOwner ? "owner" : "driver";

  const submit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync({ uuid: request.uuid, data: toDeclinePayload(values) });
      showSuccessToast("Request declined.");
      onClose();
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not decline the request.");
      // Decided or withdrawn meanwhile: show the list as it is now.
      if (httpStatusOf(error) === 409) {
        invalidateContractRequests(queryClient, scopeKey);
        onClose();
      }
    }
  });

  return (
    <FormModal
      open
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) onClose();
      }}
      title={`Decline ${CONTRACT_REQUEST_KIND_LABELS[request.kind].toLowerCase()}`}
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={onClose}
          submitLabel="Decline"
          pendingLabel="Declining…"
          isPending={mutation.isPending}
          destructive
        />
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={submit} className="flex flex-col gap-4">
          <p className="text-sm text-label-secondary">
            Nothing on contract {request.contract.contract_number ?? ""} changes.{" "}
            {who ? `${who} sees` : `The ${audience} sees`} your note in the app.
          </p>
          <FormField
            control={form.control}
            name="decision_note"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Note to the {audience} <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <Textarea {...field} rows={4} maxLength={2000} />
                </FormControl>
                <FormDescription>Say why — they read it as written.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </FormModal>
  );
}
