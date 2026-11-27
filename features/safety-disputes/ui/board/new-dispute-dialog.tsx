"use client";

import { useEffect, useMemo, useState } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { SafetyInlineError, safetyKeys } from "@/entities/safety";
import type {
  CitationRead,
  CourtUpdate,
  ExistingDispute,
  RecordOption,
} from "@/shared/api/generated/models";
import { safetyDisputesPutDisputeCourt } from "@/shared/api/generated/safety-disputes/safety-disputes";
import { safetyTicketsGetCitation } from "@/shared/api/generated/safety-tickets/safety-tickets";
import { useScopeKey } from "@/shared/tenancy";
import { useUrlParam } from "@/shared/hooks";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import { getApiErrorMessage, logger } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import {
  EditEntityField,
  EditTextareaField,
  EditTextField,
  FloatingLabel,
  FormModal,
  FormModalFooter,
  ScopedLink,
  SegmentedControl,
  floatingFieldFloatedPadding,
  floatingFieldSelectClassName,
  useScopedRouter,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { RadioGroup } from "@/shared/ui/components/radio-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { disputesKeys } from "../../api/disputes-keys";
import { useOpenDisputeMutation } from "../../hooks/use-dispute-mutations";
import {
  useDisputeOptionsQuery,
  useDisputeRecordsQuery,
  useViolationCodeQuery,
} from "../../hooks/use-disputes-queries";
import {
  disputeHref,
  existingDisputeSentence,
  groupDisputeOptions,
  parseCodeLine,
  parseExistingDisputeConflict,
} from "../../lib/dispute-display";
import {
  buildDisputeCreate,
  DUPLICATE_KINDS,
  NEW_DISPUTE_DEFAULTS,
  newDisputeSchema,
  recordParams,
  type NewDisputeValues,
  type UnitMode,
} from "../../model/new-dispute-schema";
import { DisputeOwnerField, DisputeTargetDateField, FLOATED_ICON } from "../dispute-fields";
import { DisputeOptionCard } from "./dispute-option-card";

const FORM_ID = "new-dispute-form";

/**
 * `?citation={uuid}` next to `?new=`: a ticket's "Open the court track"
 * (Safety › Tickets). New dispute opens on "Fight the ticket", and once the
 * dispute is open the ticket is linked to its court track
 * (`PUT /safety/disputes/{uuid}/court {citation_uuid}`) — the backend has no
 * "create from a ticket" (company sites + Safety 14 follow-ups, item 12).
 */
export const LINK_TICKET_PARAM = "citation";

/**
 * The court-track link for a ticket. The ticket's own number, amount, court
 * and court time go in the same PUT: the backend copies the track's values
 * back onto the ticket when `citation_uuid` is sent (`_court_to_citation`), and
 * a track opened from a violation holds the court date at midnight UTC.
 */
const ticketLinkBody = (ticket: CitationRead): CourtUpdate => ({
  citation_uuid: ticket.uuid,
  ...(ticket.court_at ? { court_at: ticket.court_at } : {}),
  ...(ticket.court_name ? { court_name: ticket.court_name } : {}),
  ...(ticket.citation_number ? { citation_number: ticket.citation_number } : {}),
  ...(ticket.amount ? { citation_amount: ticket.amount } : {}),
});

const UNIT_MODES: { value: UnitMode; label: string }[] = [
  { value: "truck", label: "Truck" },
  { value: "trailer", label: "Trailer" },
  { value: "vin", label: "VIN and plate" },
];

/** The frame's bordered 12px box (the record card, the options, a notice). */
const BOX = "rounded-xl border border-line px-3 py-2";

type OpenDisputeMutation = ReturnType<typeof useOpenDisputeMutation>;

/**
 * "New dispute" in the app's 880px form modal (Figma 6287:104337; the header
 * button and a "Not disputed" row's arrow open it, `?new=` in the URL). A
 * press outside keeps it open, so a typed-in note survives a stray click;
 * Close, Cancel and Escape drop it. While the dispute opens it can't close; on
 * success the new dispute's page opens.
 */
export function NewDisputeDialog({
  open,
  onOpenChange,
  initialRecordKey,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Opens on this record (a "Not disputed" row's arrow) instead of an empty picker. */
  initialRecordKey: string | null;
}) {
  const openDispute = useOpenDisputeMutation();
  const pending = openDispute.isPending;
  // Submit waits for a record and an option list that isn't an existing dispute.
  const [submittable, setSubmittable] = useState(false);

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="New dispute"
      size="xl"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          submitLabel="Open the dispute"
          pendingLabel="Opening…"
          isPending={pending}
          submitDisabled={!submittable}
        />
      }
    >
      <NewDisputeFields
        openDispute={openDispute}
        initialRecordKey={initialRecordKey}
        onSubmittableChange={setSubmittable}
        onOpened={() => onOpenChange(false)}
      />
    </FormModal>
  );
}

/** "DSP-… already covers this" + "Open it". */
function ExistingDisputeRow({ dispute }: { dispute: ExistingDispute }) {
  return (
    <div className={cn(BOX, "flex flex-wrap items-center justify-between gap-3 text-sm/5")}>
      <span className="font-medium text-label">{existingDisputeSentence(dispute)}</span>
      <Button asChild variant="outline" className="h-9 rounded-xl border-line px-3 shadow-none">
        <ScopedLink href={disputeHref(dispute.uuid)}>Open it</ScopedLink>
      </Button>
    </div>
  );
}

/**
 * The modal's body, top to bottom as the frame: the record picker, the
 * record's card, "What you're asking for" (every option: what it needs, who
 * decides and what it would save; the box scrolls past five), the picked
 * option's own fields, What happened, then owner and target date (not in the
 * frame; the server defaults them to the opener and 45 days out). The server's
 * sentences come back inline; the 409 "already in DSP-…" links that dispute.
 * Mounted only while the modal is open, so every opening starts blank.
 */
function NewDisputeFields({
  openDispute,
  initialRecordKey,
  onSubmittableChange,
  onOpened,
}: {
  openDispute: OpenDisputeMutation;
  initialRecordKey: string | null;
  onSubmittableChange: (submittable: boolean) => void;
  onOpened: () => void;
}) {
  const router = useScopedRouter();
  const records = useDisputeRecordsQuery(true);
  // The ticket to link, read once when the modal opens; the param then leaves
  // the URL, so a later New dispute from the header doesn't link it again.
  const [ticketParam, setTicketParam] = useUrlParam(LINK_TICKET_PARAM, {
    method: "replace",
    native: true,
  });
  const [ticketToLink] = useState(ticketParam);
  useEffect(() => {
    if (ticketParam) setTicketParam(null);
  }, [ticketParam, setTicketParam]);
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  // The ticket itself: its inspection picks the record, its court facts go with the link.
  const ticketQuery = useQuery({
    queryKey: safetyKeys.sub(scopeKey, "disputes", "ticket-to-link", ticketToLink ?? ""),
    queryFn: () => safetyTicketsGetCitation(ticketToLink ?? ""),
    enabled: Boolean(scopeKey && ticketToLink),
  });
  const waitingForTicket = Boolean(ticketToLink) && ticketQuery.isPending;
  // Only a ticket on an inspection can be fought by a court track on it.
  const ticketInspection = ticketQuery.data?.inspection?.uuid ?? null;
  const linkTicket = ticketInspection ? (ticketQuery.data ?? null) : null;
  const [serverError, setServerError] = useState<{
    message: string;
    dispute?: ExistingDispute;
  } | null>(null);

  const form = useForm<NewDisputeValues>({
    resolver: zodResolver(newDisputeSchema),
    defaultValues: initialRecordKey
      ? { ...NEW_DISPUTE_DEFAULTS, recordKey: initialRecordKey }
      : NEW_DISPUTE_DEFAULTS,
  });
  const recordKey = useWatch({ control: form.control, name: "recordKey" });
  const kind = useWatch({ control: form.control, name: "kind" });
  const requestedCode = useWatch({ control: form.control, name: "requestedCode" });
  const unitMode = useWatch({ control: form.control, name: "unitMode" });

  const record = useMemo(
    () => records.data?.find((r) => r.key === recordKey) ?? null,
    [records.data, recordKey],
  );
  const debouncedCode = useDebouncedValue(kind === "wrong_code" ? requestedCode.trim() : "", 400);
  const optionsParams = record
    ? { ...recordParams(record), ...(debouncedCode ? { requested_code: debouncedCode } : {}) }
    : null;
  const options = useDisputeOptionsQuery(optionsParams);
  const codeLookup = useViolationCodeQuery(debouncedCode);
  const codeLine = parseCodeLine(options.data?.code_line);

  // A ticket's court track: the record must be on the ticket's own inspection;
  // then "Fight the ticket" is preselected once the record offers it.
  const recordFitsTicket = Boolean(linkTicket && record?.inspection_uuid === ticketInspection);
  const offersCitation = Boolean(options.data?.options.some((o) => o.kind === "citation"));
  useEffect(() => {
    if (recordFitsTicket && offersCitation && !form.getValues("kind")) {
      form.setValue("kind", "citation", { shouldValidate: false });
    }
  }, [recordFitsTicket, offersCitation, form]);

  const grouped = useMemo(() => (records.data ? groupRecords(records.data) : []), [records.data]);
  const existing = options.data?.existing_dispute ?? null;
  const showFields = Boolean(record && options.data && !existing && kind);

  const submittable = Boolean(record && options.data && !existing);
  useEffect(() => {
    onSubmittableChange(submittable);
  }, [submittable, onSubmittableChange]);
  // A closed modal leaves nothing to submit for the next opening.
  useEffect(() => () => onSubmittableChange(false), [onSubmittableChange]);

  // Opened without a record (the header button), or with one the list doesn't
  // have (a stale ?new= link), the first one on the list is picked, so its
  // options show at once; a record from a "Not disputed" row stays.
  // From a ticket, the pick is a record on the ticket's inspection (none when
  // the list has none — never an unrelated one); a ticket with no inspection
  // isn't linked, so the usual first pick applies.
  const firstRecordKey = grouped[0]?.records[0]?.key ?? null;
  const ticketRecordKey = ticketInspection
    ? (records.data?.find((r) => r.inspection_uuid === ticketInspection)?.key ?? null)
    : null;
  const autoPickKey = !ticketToLink
    ? firstRecordKey
    : waitingForTicket
      ? null
      : linkTicket
        ? ticketRecordKey
        : firstRecordKey;
  const hasRecord = record !== null;
  useEffect(() => {
    if (autoPickKey && !hasRecord) {
      form.reset({ ...NEW_DISPUTE_DEFAULTS, recordKey: autoPickKey });
    }
  }, [autoPickKey, hasRecord, form]);

  const pickRecord = (key: string) => {
    // Radix Select inside a form answers a value set from outside (the default
    // above) with an empty change from its hidden native select — not a pick.
    if (!key) return;
    form.reset({ ...NEW_DISPUTE_DEFAULTS, recordKey: key });
    setServerError(null);
  };

  const onSubmit = form.handleSubmit((values) => {
    if (!record) return;
    setServerError(null);
    openDispute.mutate(buildDisputeCreate(values, record), {
      onSuccess: async (detail) => {
        showSuccessToast(
          detail.stage === "needs_document"
            ? `Opened ${detail.number}. Add the evidence to finish the request.`
            : `Opened ${detail.number}.`,
        );
        // Opened from a ticket as "Fight the ticket" on its inspection: link
        // the ticket to the new court track, keeping the ticket's court facts.
        if (linkTicket && recordFitsTicket && detail.kind === "citation") {
          try {
            await safetyDisputesPutDisputeCourt(detail.uuid, ticketLinkBody(linkTicket));
          } catch (error) {
            logger.captureException(error, { source: "safety-disputes.link-ticket" });
            showApiErrorToast(
              error,
              "The dispute is open, but the ticket couldn't be linked to it.",
            );
          }
          // The ticket is now fought (handling, court, no "Open the court track").
          void queryClient.invalidateQueries({ queryKey: ["safety-citations", scopeKey] });
          void queryClient.invalidateQueries({ queryKey: disputesKeys.area(scopeKey) });
        }

        onOpened();
        router.push(disputeHref(detail.uuid));
      },

      onError: (error) => {
        const conflict = parseExistingDisputeConflict(error);
        if (conflict) setServerError({ message: conflict.message, dispute: conflict.dispute });
        else setServerError({ message: getApiErrorMessage(error, "Couldn't open the dispute.") });
      },
    });
  });

  const pending = openDispute.isPending;

  return (
    <Form {...form}>
      <form
        id={FORM_ID}
        onSubmit={(event) => {
          event.preventDefault();
          void onSubmit();
        }}
        className="flex flex-col gap-2"
        noValidate
      >
        <FormField
          control={form.control}
          name="recordKey"
          render={({ field }) => (
            <FormItem className="group relative min-w-0 grid-cols-1">
              {records.isPending ? (
                <Skeleton className="h-[50px] w-full rounded-xl" />
              ) : (
                <>
                  <FloatingLabel floated={Boolean(field.value)} floatOnFocus={false} trailingIcon>
                    Violation or crash
                  </FloatingLabel>
                  <Select
                    value={field.value || undefined}
                    onValueChange={pickRecord}
                    disabled={pending}
                  >
                    <FormControl>
                      <SelectTrigger
                        className={cn(
                          floatingFieldSelectClassName,
                          field.value && [floatingFieldFloatedPadding, FLOATED_ICON],
                        )}
                      >
                        {/* The label is rendered here so a long one ends in "…". */}
                        <SelectValue>
                          {record ? <span className="min-w-0 truncate">{record.label}</span> : null}
                        </SelectValue>
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {grouped.map((group) => (
                        <SelectGroup key={group.group}>
                          <SelectLabel>{group.group}</SelectLabel>
                          {group.records.map((r) => (
                            <SelectItem key={r.key} value={r.key}>
                              {r.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      ))}
                    </SelectContent>
                  </Select>
                </>
              )}
              {records.isError ? (
                <SafetyInlineError>
                  {getApiErrorMessage(records.error, "Couldn't load the records.")}
                </SafetyInlineError>
              ) : null}
              <FormMessage />
            </FormItem>
          )}
        />

        {ticketToLink && ticketQuery.data ? (
          <p className="text-sm/5 text-label-secondary">
            {!linkTicket
              ? "This ticket has no inspection, so it can't be linked to a court track. Track its court date and result on the ticket."
              : recordFitsTicket
                ? "Open it as “Fight the ticket” and the ticket is linked to its court track."
                : "Pick a violation from the ticket's inspection to link the ticket to the court track."}
          </p>
        ) : null}
        {record ? (
          options.isPending ? (
            <>
              <Skeleton className="h-[60px] w-full rounded-xl" />
              <Skeleton className="h-[220px] w-full rounded-xl" />
            </>
          ) : options.isError ? (
            <SafetyInlineError>
              {getApiErrorMessage(options.error, "Couldn't load the options.")}
            </SafetyInlineError>
          ) : options.data ? (
            <>
              <div className={cn(BOX, "flex min-w-0 flex-col gap-0.5")}>
                <span className="text-base/6 font-semibold text-label">
                  {options.data.record.title}
                </span>
                <span className="text-sm/5 font-medium text-label-secondary">
                  {options.data.record.line}
                </span>
              </div>

              {existing ? (
                <ExistingDisputeRow dispute={existing} />
              ) : (
                <div className={cn(BOX, "flex max-h-[457px] min-h-0 flex-col gap-2")}>
                  <h3 id="new-dispute-options" className="text-base/6 font-semibold text-label">
                    What you’re asking for
                  </h3>
                  <FormField
                    control={form.control}
                    name="kind"
                    render={({ field }) => (
                      <FormItem className="flex min-h-0 flex-col gap-2">
                        <FormControl>
                          <RadioGroup
                            aria-labelledby="new-dispute-options"
                            value={field.value || ""}
                            onValueChange={(next) => {
                              form.setValue("kind", next, { shouldValidate: false });
                              form.clearErrors();
                              setServerError(null);
                            }}
                            disabled={pending}
                            className="flex min-h-0 flex-col gap-[5px] overflow-y-auto"
                          >
                            {/* `options.data` is set in this branch; the narrowing
                                doesn't reach into the render callback. */}
                            {groupDisputeOptions(options.data?.options ?? []).flatMap((group) =>
                              group.options.map((option) => (
                                <DisputeOptionCard
                                  key={option.kind}
                                  option={option}
                                  checked={kind === option.kind}
                                />
                              )),
                            )}
                          </RadioGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              )}
            </>
          ) : null
        ) : null}

        {showFields ? (
          <>
            {kind === "wrong_code" ? (
              <div className="flex flex-col gap-1">
                <EditTextField
                  control={form.control}
                  name="requestedCode"
                  label="Code it should be"
                  placeholder="For example 392.2-SLLS2"
                  required
                  disabled={pending}
                />
                <p
                  className={cn(
                    "px-1 text-[13px]/5",
                    codeLine?.code === "saves" ? "text-accent-green" : "text-label-secondary",
                  )}
                >
                  {codeLine?.text ??
                    "Rooler looks up the code’s severity and shows what it would save."}
                </p>
                {codeLookup.data ? (
                  <p className="px-1 text-xs/4 text-label-secondary">
                    {[
                      codeLookup.data.code,
                      codeLookup.data.description,
                      codeLookup.data.basic_name,
                      `severity ${codeLookup.data.severity_weight}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                ) : null}
              </div>
            ) : null}

            {kind === "wrong_driver" ? (
              <EditEntityField
                control={form.control}
                name="correctDriverUuid"
                label="Driver who was driving"
                entityType="driver"
                required
                disabled={pending}
              />
            ) : null}

            {kind === "wrong_unit" ? (
              <div className="flex flex-col gap-2">
                <SegmentedControl
                  ariaLabel="The right unit"
                  className="self-start"
                  value={unitMode}
                  options={UNIT_MODES}
                  onValueChange={(next) => {
                    form.setValue("unitMode", next);
                    form.setValue("correctUnitUuid", null);
                    form.clearErrors("correctUnitUuid");
                  }}
                />
                {unitMode === "vin" ? (
                  <>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <EditTextField
                        control={form.control}
                        name="correctVin"
                        label="VIN"
                        required
                        disabled={pending}
                      />
                      <EditTextField
                        control={form.control}
                        name="correctPlate"
                        label="Plate"
                        required
                        disabled={pending}
                      />
                    </div>
                    {/* The unit's rule speaks for both boxes. */}
                    <FormField
                      control={form.control}
                      name="correctUnitUuid"
                      render={() => (
                        <FormItem>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </>
                ) : (
                  <EditEntityField
                    key={unitMode}
                    control={form.control}
                    name="correctUnitUuid"
                    label={unitMode === "truck" ? "The right truck" : "The right trailer"}
                    entityType={unitMode}
                    params={{ allowUnavailable: true }}
                    required
                    disabled={pending}
                  />
                )}
              </div>
            ) : null}

            {DUPLICATE_KINDS.has(kind) ? (
              <EditTextField
                control={form.control}
                name="duplicateReportNumber"
                label="Report number of the other copy"
                disabled={pending}
              />
            ) : null}

            <EditTextareaField
              control={form.control}
              name="note"
              label="What happened"
              disabled={pending}
            />

            {/* Not in the frame, kept for now (2026-11-02): blank = the server's defaults. */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <DisputeOwnerField
                control={form.control}
                name="ownerUuid"
                noneLabel="You"
                disabled={pending}
              />
              <DisputeTargetDateField
                control={form.control}
                name="targetDate"
                placeholder="45 days out"
                disabled={pending}
              />
            </div>
          </>
        ) : null}

        {serverError ? (
          <div className="flex flex-wrap items-center gap-3">
            <SafetyInlineError>{serverError.message}</SafetyInlineError>
            {serverError.dispute ? (
              <Button
                asChild
                variant="outline"
                className="h-9 rounded-xl border-line px-3 shadow-none"
              >
                <ScopedLink href={disputeHref(serverError.dispute.uuid)}>Open it</ScopedLink>
              </Button>
            ) : null}
          </div>
        ) : null}
      </form>
    </Form>
  );
}

/** Records grouped as the backend labels them ("Violations", then "Crashes"). */
function groupRecords(records: readonly RecordOption[]) {
  const groups = new Map<string, RecordOption[]>();
  for (const r of records) {
    const list = groups.get(r.group) ?? [];
    list.push(r);
    groups.set(r.group, list);
  }
  return [...groups.entries()].map(([group, list]) => ({ group, records: list }));
}
