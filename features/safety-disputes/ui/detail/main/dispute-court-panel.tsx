"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import type { CourtRead, DisputeDetail } from "@/shared/api/generated/models";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import { SafetyMainPanel, SafetyToneChip, safetyPanelButtonClass } from "@/entities/safety";
import {
  DateTimeField,
  DetailSideCardRow,
  EditDateField,
  EditSelectField,
  EntitySelect,
  FormModal,
  FormModalFooter,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

import {
  useCourtResultMutation,
  usePaymentHoldMutation,
  usePutCourtMutation,
} from "../../../hooks/use-dispute-mutations";
import {
  COURT_OUTCOME_OPTIONS,
  courtChip,
  feeLine,
  formatShortDate,
  lawyerLine,
  lawyerUuid,
  ticketLine,
  type CourtOutcomeValue,
} from "../../../lib/dispute-display";
import {
  buildCourtUpdate,
  courtResultSchema,
  courtSchema,
  toLocalDateTimeValue,
  type CourtResultValues,
  type CourtValues,
} from "../../../model/new-dispute-schema";
import { EVIDENCE_ACCEPT, FileButton } from "../file-button";

const courtValuesOf = (court: CourtRead): CourtValues => ({
  citationNumber: court.citation_number ?? "",
  citationAmount: court.citation_amount ?? "",
  courtName: court.court_name ?? "",
  courtAt: toLocalDateTimeValue(court.court_at),
  lawyerContactUuid: lawyerUuid(court.lawyer),
  feeAmount: court.fee_amount ?? "",
  feeType: court.fee_type === "flat" || court.fee_type === "hourly" ? court.fee_type : "",
  feePaidBy:
    court.fee_paid_by === "company" || court.fee_paid_by === "driver" ? court.fee_paid_by : "",
});

/** PUT court: ticket, court, date, lawyer (a company contact), fee and who pays. */
function CourtEditDialog({
  disputeUuid,
  court,
  open,
  onOpenChange,
}: {
  disputeUuid: string;
  court: CourtRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const put = usePutCourtMutation(disputeUuid);
  const initial = courtValuesOf(court);
  const form = useForm<CourtValues>({
    resolver: zodResolver(courtSchema),
    defaultValues: initial,
  });

  useEffect(() => {
    if (open) form.reset(courtValuesOf(court));
  }, [open, court, form]);

  const onSubmit = form.handleSubmit((values) => {
    const body = buildCourtUpdate(values, courtValuesOf(court));
    if (Object.keys(body).length === 0) {
      onOpenChange(false);
      return;
    }
    put.mutate(body, { onSuccess: () => onOpenChange(false) });
  });

  const text = (name: keyof CourtValues, label: string, props?: { inputMode?: "decimal" }) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input {...field} value={(field.value as string) ?? ""} {...props} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Court details"
      size="md"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId="court-edit-form"
          onCancel={() => onOpenChange(false)}
          isPending={put.isPending}
        />
      }
    >
      <Form {...form}>
        <form
          id="court-edit-form"
          onSubmit={onSubmit}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          noValidate
        >
          {text("citationNumber", "Citation number")}
          {text("citationAmount", "Ticket amount", { inputMode: "decimal" })}
          {text("courtName", "Court")}
          <FormField
            control={form.control}
            name="courtAt"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Court date</FormLabel>
                <DateTimeField value={field.value} onChange={field.onChange} />
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="lawyerContactUuid"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Lawyer</FormLabel>
                <EntitySelect
                  entityType="contact_person"
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Pick the lawyer from your contacts"
                  allowNone
                />
                <FormMessage />
              </FormItem>
            )}
          />
          {text("feeAmount", "Lawyer’s fee", { inputMode: "decimal" })}
          <FormField
            control={form.control}
            name="feeType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Fee type</FormLabel>
                <Select value={field.value || undefined} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Choose" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="flat">Flat</SelectItem>
                    <SelectItem value="hourly">Hourly</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="feePaidBy"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Who pays the fee</FormLabel>
                <Select value={field.value || undefined} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Choose" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="company">The company</SelectItem>
                    <SelectItem value="driver">The driver</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </FormModal>
  );
}

/** "Save the result": all five court outcomes, the decision date and the court papers. */
function CourtResultForm({ dispute, court }: { dispute: DisputeDetail; court: CourtRead }) {
  const result = useCourtResultMutation(dispute.uuid);
  const form = useForm<CourtResultValues>({
    resolver: zodResolver(courtResultSchema),
    defaultValues: { outcome: "", decidedOn: "" },
  });
  const [papers, setPapers] = useState<File | null>(null);
  // The papers' file uuid once uploaded: a retry after a failed result sends
  // it again instead of uploading a second copy. Picking another file resets it.
  const [papersUuid, setPapersUuid] = useState<string | null>(null);
  const after = formatShortDate(court.court_at);

  const pickPapers = (file: File) => {
    setPapers(file);
    setPapersUuid(null);
  };

  const save = form.handleSubmit((values) => {
    result.mutate(
      {
        outcome: values.outcome as CourtOutcomeValue,
        decidedOn: values.decidedOn,
        courtPapers: papers,
        courtPapersUuid: papersUuid,
        knownDocumentUuids: dispute.documents.map((doc) => doc.uuid),
        onPapersUploaded: setPapersUuid,
      },
      {
        onSuccess: () => {
          setPapers(null);
          setPapersUuid(null);
        },
      },
    );
  });

  return (
    <Form {...form}>
      <form onSubmit={save} className="flex flex-col gap-2" noValidate>
        <div className="grid grid-cols-1 gap-2 @lg:grid-cols-[minmax(0,1fr)_180px]">
          <EditSelectField
            control={form.control}
            name="outcome"
            label={after ? `Court result, after ${after}` : "Court result"}
            options={COURT_OUTCOME_OPTIONS}
            required
            disabled={result.isPending}
          />
          <EditDateField
            control={form.control}
            name="decidedOn"
            label="Decided on"
            disabled={result.isPending}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FileButton
            variant="outline"
            accept={EVIDENCE_ACCEPT}
            className={safetyPanelButtonClass}
            onFile={pickPapers}
          >
            Attach the court papers
          </FileButton>
          <span className="min-w-0 truncate text-sm/5 font-medium text-label-secondary">
            {papers ? papers.name : "No file yet"}
          </span>
          <Button
            type="submit"
            className="ml-auto h-9 rounded-xl px-3 shadow-none"
            disabled={result.isPending}
          >
            {result.isPending ? "Saving…" : "Save the result"}
          </Button>
        </div>
      </form>
    </Form>
  );
}

/**
 * Court (not in the frame; Q-D2): a ticket's dispute is decided in court
 * first. The panel beside DataQs request, left of it: the ticket, the court
 * date, the lawyer and the fee as name: value rows; while the result is
 * pending, the don't-pay warning with the payroll hold and the result form;
 * once decided, the result. "Edit court details" at its foot.
 */
export function DisputeCourtPanel({
  dispute,
  canWrite,
  id,
}: {
  dispute: DisputeDetail;
  canWrite: boolean;
  /** The anchor the next step's "Save the court result" scrolls to. */
  id?: string;
}) {
  const court = dispute.court;
  const [editing, setEditing] = useState(false);
  const hold = usePaymentHoldMutation(dispute.uuid);
  if (!court) return null;

  const chip = courtChip(court);
  const open = dispute.status === "open";
  const pending = !court.outcome;
  const editable = canWrite && open && pending;
  const courtDate = [court.court_at ? formatDateTime(court.court_at) : null, court.court_name]
    .filter(Boolean)
    .join(" · ");

  const facts: { label: string; value: string | null }[] = [
    { label: "Ticket", value: ticketLine(court) },
    { label: "Court date", value: courtDate || null },
    { label: "Lawyer", value: lawyerLine(court.lawyer) },
    { label: "Fee", value: feeLine(court) },
  ];

  return (
    <SafetyMainPanel
      name="safety-dispute-court"
      id={id}
      title="Court"
      chip={<SafetyToneChip label={chip.label} tone={chip.tone} />}
      footer={
        editable ? (
          <Button
            type="button"
            variant="outline"
            className={safetyPanelButtonClass}
            onClick={() => setEditing(true)}
          >
            Edit court details
          </Button>
        ) : null
      }
    >
      <div className="@container flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          {facts.map((fact) => (
            <DetailSideCardRow key={fact.label} label={fact.label} className="items-start">
              {fact.value ?? <span className="text-label-tertiary">—</span>}
            </DetailSideCardRow>
          ))}
        </div>

        {pending && open ? (
          <div className="flex flex-col gap-2 rounded-xl border border-accent-orange/40 bg-accent-orange/10 px-3 py-2.5 text-sm/5 font-medium text-accent-orange">
            <p>
              Don’t pay the ticket. Paying usually counts as a conviction, and then the{" "}
              {dispute.points_at_stake ?? 0} points stay.
              {court.payment_hold_at
                ? ` Payroll has a hold on it, and the driver was told on ${formatShortDate(court.payment_hold_at)}.`
                : ""}
            </p>
            {!court.payment_hold_at && canWrite ? (
              <Button
                type="button"
                variant="outline"
                className={`${safetyPanelButtonClass} self-start`}
                disabled={hold.isPending}
                onClick={() => hold.mutate()}
              >
                {hold.isPending ? "Saving…" : "Put the ticket payment on hold"}
              </Button>
            ) : null}
          </div>
        ) : null}

        {pending && open && canWrite ? <CourtResultForm dispute={dispute} court={court} /> : null}

        {!pending ? (
          <p className="text-sm/5 font-medium text-label">
            {court.result_text ??
              (court.decided_on ? `Decided ${formatDate(court.decided_on)}.` : null)}
          </p>
        ) : null}
      </div>

      {editable ? (
        <CourtEditDialog
          disputeUuid={dispute.uuid}
          court={court}
          open={editing}
          onOpenChange={setEditing}
        />
      ) : null}
    </SafetyMainPanel>
  );
}
