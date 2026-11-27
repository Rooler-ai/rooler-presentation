"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { EsignFormRead, EsignTemplateRead } from "@/shared/api/generated/models";
import { getErrorMessage } from "@/shared/lib/errors";
import { useSingleCompanyId } from "@/shared/tenancy";
import {
  EditEntityField,
  EditTextField,
  FormModal,
  FormModalFooter,
  PillTabs,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useEsignSendMutation } from "../hooks/use-esign-settings";
import {
  ESIGN_SEND_DEFAULTS,
  ESIGN_SEND_TO,
  ESIGN_SEND_TO_LABELS,
  esignSendBody,
  esignSendNeedsCountersigner,
  esignSendSchema,
  esignSendTitle,
  esignSentToast,
  type EsignSendTarget,
  type EsignSendTo,
  type EsignSendValues,
} from "../model/send-form";
import { EsignServerError } from "./esign-server-error";

export type { EsignSendTarget } from "../model/send-form";

const FORM_ID = "esign-send-form";

const SEND_TO_ITEMS = ESIGN_SEND_TO.map((value) => ({ value, label: ESIGN_SEND_TO_LABELS[value] }));

/**
 * "Send document" (Figma 6452:120921): the 440px modal — a Driver / Candidate
 * / Email switch (80px TapBar items), then the driver picker, the candidate
 * picker or an email field, Cancel and Send. Opened by "Send (N)" over the
 * checked documents, or a package row's send button; sends through
 * `POST /esign/send` (BAC-511). A document the carrier countersigns adds a
 * countersigner picker — the backend refuses the send without one; the frame
 * has no such field. The backend's refusal (409: blanks or an unplaced
 * signature; 422) shows as sent above the fields; a sent package toasts and
 * the whole section refetches, the Submitted lists with it.
 */
export function EsignSendDialog({
  target,
  forms,
  templates,
  onOpenChange,
  onSent,
}: {
  target: EsignSendTarget | null;
  forms: EsignFormRead[];
  templates: EsignTemplateRead[];
  onOpenChange: (open: boolean) => void;
  /** After a send went out — the Documents tab clears its checks. */
  onSent?: () => void;
}) {
  const open = target !== null;
  const send = useEsignSendMutation();
  const companyUuid = useSingleCompanyId();
  const [serverError, setServerError] = useState<string | null>(null);

  const needsCountersigner = useMemo(
    () => (target ? esignSendNeedsCountersigner(target, forms, templates) : false),
    [target, forms, templates],
  );
  const resolver = useMemo(
    () =>
      zodResolver(
        esignSendSchema({ countersigner: needsCountersigner }),
      ) as unknown as Resolver<EsignSendValues>,
    [needsCountersigner],
  );
  const form = useForm<EsignSendValues>({ resolver, defaultValues: ESIGN_SEND_DEFAULTS });
  const { reset } = form;
  const to = useWatch({ control: form.control, name: "to" });

  useEffect(() => {
    if (!open) return;
    reset(ESIGN_SEND_DEFAULTS);
    setServerError(null);
  }, [open, reset]);

  const title = esignSendTitle(
    target?.kind === "package"
      ? { kind: "package" }
      : { kind: "documents", count: target?.formUuids.length ?? 1 },
  );

  const onSubmit = (values: EsignSendValues) => {
    if (!target) return;
    setServerError(null);
    send.mutate(esignSendBody(values, target), {
      onSuccess: (sent) => {
        showSuccessToast(esignSentToast(sent, values));
        onOpenChange(false);
        onSent?.();
      },
      onError: (error) => setServerError(getErrorMessage(error)),
    });
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!send.isPending) onOpenChange(next);
      }}
      title={title}
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          submitLabel="Send"
          pendingLabel="Sending…"
          isPending={send.isPending}
        />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-2"
          noValidate
        >
          <PillTabs
            items={SEND_TO_ITEMS}
            value={to}
            onChange={(next: EsignSendTo) => form.setValue("to", next)}
            itemClassName="w-20"
            className="self-start"
            ariaLabel="Send to"
          />
          {to === "driver" ? (
            <EditEntityField
              key="driver"
              control={form.control}
              name="driverUuid"
              label="Driver"
              entityType="driver"
              required
            />
          ) : to === "candidate" ? (
            <EditEntityField
              key="candidate"
              control={form.control}
              name="candidateUuid"
              label="Candidate"
              entityType="candidate"
              required
            />
          ) : (
            <EditTextField key="email" control={form.control} name="email" label="Email" required />
          )}
          {needsCountersigner ? (
            // Who signs for the carrier after the driver: one of this
            // company's users (the whole organisation's when several are selected).
            <EditEntityField
              control={form.control}
              name="countersignerUserUuid"
              label="Countersigner"
              entityType="user"
              params={companyUuid ? { companyUuid } : undefined}
              required
            />
          ) : null}
          <EsignServerError message={serverError} />
        </form>
      </Form>
    </FormModal>
  );
}
