"use client";

import { useId, useState } from "react";
import { useForm } from "react-hook-form";

import type { InspectionViolationRead } from "@/shared/api/generated/models";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import {
  EditDateField,
  EditTextField,
  FormModal,
  FormModalFooter,
  ScopedLink,
  showApiErrorToast,
  showSuccessToast,
  useScopedRouter,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useCreateTicketFromViolation } from "../../hooks";
import {
  existingTicketUuidOf,
  violationTicketBody,
  type ViolationTicketFormValues,
} from "../../lib/violation-tickets";

/** Safety › Tickets' detail page (app-relative; the scoped router / link add the org). */
export const ticketPageHref = (uuid: string) => `/safety/tickets/${encodeURIComponent(uuid)}`;

const digitsOnly = (raw: string) => raw.replace(/\D/g, "").slice(0, 3);
/** `CitationFromViolation.citation_number`: at most 60 characters. */
const ticketNumber = (raw: string) => raw.slice(0, 60);
const money = (raw: string) => {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const [whole, ...rest] = cleaned.split(".");
  return rest.length > 0 ? `${whole ?? ""}.${rest.join("").slice(0, 2)}` : (whole ?? "");
};

/**
 * "Create ticket" from an inspection violation
 * (`POST /safety/citations/from-violation`, handoff safety 14 §1): the
 * inspection gives the driver, truck, date, state and charge; this asks only
 * for what the inspection may not have — the ticket number (the violation's
 * by default), the fine, the plead-by date and the mph over. On success it
 * opens the new ticket; a 409 says a ticket already exists and links to it.
 */
export function ViolationTicketDialog({
  violation,
  onClose,
}: {
  violation: InspectionViolationRead;
  onClose: () => void;
}) {
  const formId = useId();
  const router = useScopedRouter();
  const create = useCreateTicketFromViolation();
  const [existingUuid, setExistingUuid] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<ViolationTicketFormValues>({
    defaultValues: {
      citationNumber: violation.citation_number ?? "",
      amount: "",
      responseDueOn: "",
      speedOverMph: "",
    },
  });

  const submit = form.handleSubmit((values) => {
    setServerError(null);
    setExistingUuid(null);
    create.mutate(violationTicketBody(violation.uuid, values), {
      onSuccess: (ticket) => {
        showSuccessToast("Ticket created.");
        onClose();
        router.push(ticketPageHref(ticket.uuid));
      },
      onError: (error) => {
        const existing = existingTicketUuidOf(error);
        if (existing) {
          setExistingUuid(existing);
          return;
        }
        if (httpStatusOf(error) === 422) {
          // "Type the ticket number: the violation has none."
          setServerError(getApiErrorMessage(error, "Check the ticket details."));
          return;
        }
        showApiErrorToast(error, "Couldn't create the ticket.");
      },
    });
  });

  return (
    <FormModal
      open
      onOpenChange={(next) => {
        if (!next && !create.isPending) onClose();
      }}
      title="Create ticket"
      size="sm"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={onClose}
          isPending={create.isPending}
          submitLabel="Create ticket"
          pendingLabel="Creating…"
          submitDisabled={existingUuid !== null}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-2">
          <p className="text-[13px] text-label-secondary">
            {[violation.code, violation.description].filter(Boolean).join(" · ")}
          </p>
          <p className="text-xs text-label-tertiary">
            The driver, truck, date, state and charge come from the inspection.
          </p>
          {existingUuid ? (
            <p role="alert" className="text-sm text-label">
              A ticket already exists for this violation.{" "}
              <ScopedLink
                href={ticketPageHref(existingUuid)}
                className="font-medium text-primary hover:underline"
                onClick={onClose}
              >
                Open the ticket
              </ScopedLink>
            </p>
          ) : null}
          {serverError ? (
            <p role="alert" className="text-sm text-accent-red">
              {serverError}
            </p>
          ) : null}
          <EditTextField
            control={form.control}
            name="citationNumber"
            label="Ticket number"
            sanitize={ticketNumber}
            disabled={create.isPending}
          />
          <EditTextField
            control={form.control}
            name="amount"
            label="Fine ($)"
            inputMode="decimal"
            sanitize={money}
            disabled={create.isPending}
          />
          <EditDateField
            control={form.control}
            name="responseDueOn"
            label="Plead by"
            disabled={create.isPending}
          />
          <EditTextField
            control={form.control}
            name="speedOverMph"
            label="Mph over the limit (speeding only)"
            inputMode="numeric"
            sanitize={digitsOnly}
            disabled={create.isPending}
          />
        </form>
      </Form>
    </FormModal>
  );
}
