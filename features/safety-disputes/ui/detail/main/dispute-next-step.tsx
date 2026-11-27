"use client";

import { useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { SafetyInlineError, SafetyToneChip } from "@/entities/safety";
import type { DataQsRequestRead, DisputeDetail } from "@/shared/api/generated/models";
import { getApiErrorMessage } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { EditTextareaField } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { IconArrowNarrowUpRight, IconDownload01, IconShare02 } from "@/shared/ui/icons";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import {
  useAddDisputeFileMutation,
  useDownloadPackageMutation,
  usePatchDataqsRequestMutation,
  useReconsiderationMutation,
} from "../../../hooks/use-dispute-mutations";
import {
  dataqsRequestType,
  dataqsReviewer,
  disputeNextStep,
  evidenceUploadLabel,
} from "../../../lib/dispute-display";
import {
  dataqsFiledSchema,
  reconsiderationSchema,
  type DataqsFiledValues,
  type ReconsiderationValues,
} from "../../../model/new-dispute-schema";
import { FileButton } from "../file-button";

/** The panel's 36px buttons (Figma 6267:103494): 12px corners, the icon 6px before the label. */
const BUTTON = "h-9 gap-1.5 rounded-xl px-3 shadow-none";
/** The same, outline. */
const OUTLINE_BUTTON = `${BUTTON} border-line`;
/** A long label wraps instead of running out of a narrow column. */
const WRAPPING = "h-auto min-h-9 max-w-full py-2 text-left whitespace-normal";

/** The missing files, each with its upload — one beside the line, several in rows. */
function UploadAction({
  dispute,
  request,
  line,
}: {
  dispute: DisputeDetail;
  request: DataQsRequestRead;
  line: ReactNode;
}) {
  const addFile = useAddDisputeFileMutation(dispute.uuid);
  const missing = request.missing_evidence ?? [];
  // One upload at a time; only the row being sent says so.
  const sending = addFile.isPending ? addFile.variables?.evidenceKey : undefined;
  const upload = (slot: (typeof missing)[number], label: string) => (
    <FileButton
      key={slot.key}
      className={`${BUTTON} ${WRAPPING}`}
      disabled={addFile.isPending}
      onFile={(file) =>
        addFile.mutate(
          { file, evidenceKey: slot.key },
          { onError: (e) => showApiErrorToast(e, "Couldn't add the document.") },
        )
      }
    >
      <IconShare02 className="size-4 shrink-0" aria-hidden />
      {sending === slot.key ? "Uploading…" : label}
    </FileButton>
  );

  if (missing.length <= 1) {
    const slot = missing[0];
    return (
      <StepBody line={line}>{slot ? upload(slot, evidenceUploadLabel(slot.name)) : null}</StepBody>
    );
  }
  return (
    <div className="flex flex-col gap-3 p-3">
      <StepLine>{line}</StepLine>
      <ul className="flex flex-col gap-2">
        {missing.map((slot) => (
          <li
            key={slot.key}
            className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2"
          >
            <div className="flex min-w-0 flex-col text-sm/5 font-medium">
              <span className="text-label">{slot.name}</span>
              {slot.why ? <span className="text-label-secondary">{slot.why}</span> : null}
            </div>
            {upload(slot, "Upload")}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One numbered row of the filing steps: what to do on the left, its action on the right. */
function FilingStep({
  n,
  title,
  sub,
  stack = false,
  children,
}: {
  n: number;
  title: string;
  sub: string;
  /** A wide action (a field and a button) drops under the text in a narrow list. */
  stack?: boolean;
  children: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-3 py-2.5 last:border-b-0">
      <span
        aria-hidden
        className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-secondary text-xs font-semibold text-label-secondary"
      >
        {n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm/5 font-medium text-label">{title}</span>
        <span className="text-xs/4 font-medium text-label-secondary">{sub}</span>
      </div>
      <div
        className={cn(
          "flex max-w-full shrink-0 flex-wrap items-center gap-2",
          stack && "w-full pl-9 @xl:w-auto @xl:pl-0",
        )}
      >
        {children}
      </div>
    </li>
  );
}

/**
 * Ready to file: the three steps as one bordered list, as the rail's record
 * card — download the package, file it in DataQs, enter the request number
 * ("I filed it") — each with its 36px action on the right.
 */
function FileAction({ dispute, request }: { dispute: DisputeDetail; request: DataQsRequestRead }) {
  const download = useDownloadPackageMutation(dispute.uuid);
  const patch = usePatchDataqsRequestMutation(dispute.uuid);
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<DataqsFiledValues>({
    resolver: zodResolver(dataqsFiledSchema),
    defaultValues: { number: "" },
  });
  const dataqsUrl = request.draft?.dataqs_url || "https://dataqs.fmcsa.dot.gov/";

  const filed = form.handleSubmit((values) => {
    setServerError(null);
    patch.mutate(
      {
        requestUuid: request.uuid,
        body: { status: "filed", dataqs_request_number: values.number },
      },
      {
        onError: (e) => setServerError(getApiErrorMessage(e, "Couldn't save the request number.")),
      },
    );
  });

  return (
    <Form {...form}>
      <form onSubmit={filed} className="flex flex-col gap-2" noValidate>
        <ol className="@container flex flex-col overflow-hidden rounded-2xl border border-line">
          <FilingStep
            n={1}
            title="Download the package"
            sub="The request text and every file, as one ZIP."
          >
            <Button
              type="button"
              variant="outline"
              className={OUTLINE_BUTTON}
              disabled={download.isPending}
              onClick={() => download.mutate(request.uuid)}
            >
              <IconDownload01 className="size-4" aria-hidden />
              {download.isPending ? "Preparing…" : "Download"}
            </Button>
          </FilingStep>
          <FilingStep
            n={2}
            title="File it in DataQs"
            sub="Rooler can’t file for you: DataQs has no way in."
          >
            <Button asChild variant="outline" className={OUTLINE_BUTTON}>
              <a href={dataqsUrl} target="_blank" rel="noreferrer">
                Open DataQs
                <IconArrowNarrowUpRight className="size-4" aria-hidden />
              </a>
            </Button>
          </FilingStep>
          <FilingStep
            n={3}
            title="Enter the request number"
            sub="The one DataQs gives you, so Rooler can watch for the decision."
            stack
          >
            <FormField
              control={form.control}
              name="number"
              render={({ field }) => (
                <FormItem className="min-w-0 flex-1 @xl:flex-none">
                  <FormControl>
                    <Input
                      {...field}
                      onChange={(e) => {
                        field.onChange(e);
                        setServerError(null);
                      }}
                      aria-label="DataQs request number"
                      placeholder="2026-1234567"
                      autoComplete="off"
                      disabled={patch.isPending}
                      className="h-9 w-full rounded-xl border-line bg-surface text-sm font-medium shadow-none placeholder:font-normal placeholder:text-label-quaternary @xl:w-44"
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <Button type="submit" className={BUTTON} disabled={patch.isPending}>
              {patch.isPending ? "Saving…" : "I filed it"}
            </Button>
          </FilingStep>
        </ol>
        {/* The number's rule and the server's answer, under the list. */}
        <FormField
          control={form.control}
          name="number"
          render={() => (
            <FormItem>
              <FormMessage />
            </FormItem>
          )}
        />
        <SafetyInlineError>{serverError}</SafetyInlineError>
      </form>
    </Form>
  );
}

/** Waiting on the reviewer: record what they decided. */
function DecisionActions({
  dispute,
  request,
}: {
  dispute: DisputeDetail;
  request: DataQsRequestRead;
}) {
  const patch = usePatchDataqsRequestMutation(dispute.uuid);
  const reviewer = dataqsReviewer(request);
  const decide = (status: "accepted" | "denied") =>
    patch.mutate(
      { requestUuid: request.uuid, body: { status } },
      { onError: (e) => showApiErrorToast(e, "Couldn't record the decision.") },
    );
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        variant="outline"
        className={`${OUTLINE_BUTTON} ${WRAPPING}`}
        disabled={patch.isPending}
        onClick={() => decide("accepted")}
      >
        {reviewer} removed it
      </Button>
      <Button
        type="button"
        variant="outline"
        className={`${OUTLINE_BUTTON} ${WRAPPING}`}
        disabled={patch.isPending}
        onClick={() => decide("denied")}
      >
        {reviewer} denied it
      </Button>
    </div>
  );
}

/**
 * Lost: "Ask for reconsideration" beside the line; pressed, the form takes the
 * panel's width under it — what's new, the new evidence — and the
 * reconsideration is drafted.
 */
function ReconsiderAction({ dispute, line }: { dispute: DisputeDetail; line: ReactNode }) {
  const reconsider = useReconsiderationMutation(dispute.uuid);
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<ReconsiderationValues>({
    resolver: zodResolver(reconsiderationSchema),
    defaultValues: { whatsNew: "", file: null },
  });

  const submit = form.handleSubmit((values) => {
    // The resolver only lets a real File through; this narrows it for the compiler.
    if (!(values.file instanceof File)) return;
    setServerError(null);
    reconsider.mutate(
      { whatsNew: values.whatsNew, file: values.file },
      {
        onSuccess: () => setOpen(false),
        onError: (e) =>
          setServerError(getApiErrorMessage(e, "Couldn't prepare the reconsideration.")),
      },
    );
  });

  if (!open) {
    return (
      <StepBody line={line}>
        <Button type="button" className={BUTTON} onClick={() => setOpen(true)}>
          Ask for reconsideration
        </Button>
      </StepBody>
    );
  }
  return (
    <Form {...form}>
      <form onSubmit={submit} className="flex flex-col gap-2 p-3" noValidate>
        <StepLine>{line}</StepLine>
        <EditTextareaField
          control={form.control}
          name="whatsNew"
          label="What’s new since the denial"
          placeholder="For example: the city trimmed the tree on Sep 20, and its work order says the branches covered the sign."
          disabled={reconsider.isPending}
        />
        <FormField
          control={form.control}
          name="file"
          render={({ field }) => (
            <FormItem className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <FileButton variant="outline" className={OUTLINE_BUTTON} onFile={field.onChange}>
                  <IconShare02 className="size-4" aria-hidden />
                  Attach the new evidence
                </FileButton>
                <span className="text-sm/5 font-medium text-label-secondary">
                  {field.value ? field.value.name : "No file yet"}
                </span>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <SafetyInlineError>{serverError}</SafetyInlineError>
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            className={OUTLINE_BUTTON}
            disabled={reconsider.isPending}
            onClick={() => {
              setOpen(false);
              setServerError(null);
              form.clearErrors();
            }}
          >
            Cancel
          </Button>
          <Button type="submit" className={BUTTON} disabled={reconsider.isPending}>
            {reconsider.isPending ? "Preparing…" : "Prepare the reconsideration"}
          </Button>
        </div>
      </form>
    </Form>
  );
}

/** The step's line (Figma 6267:103472: 14/20 medium, kept to a readable measure). */
function StepLine({ children }: { children: ReactNode }) {
  return (
    <p className="max-w-[40rem] min-w-0 flex-1 text-sm/5 font-medium break-words text-label">
      {children}
    </p>
  );
}

/** The line on the left, the action on the right; stacked once the panel narrows. */
function StepBody({ line, children }: { line: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-3">
      <StepLine>{line}</StepLine>
      {children ? <div className="flex max-w-full shrink-0">{children}</div> : null}
    </div>
  );
}

/**
 * The next step (Figma 6267:103466): a 16px-radius box — the step's title on
 * the card background with the request type's chip, then what it waits on and
 * the action that moves it, by stage (`disputeNextStep`): upload the missing
 * file, file the request in DataQs, record the reviewer's decision, go to the
 * court's result, ask for a reconsideration — or, once closed, how it ended.
 * The actions need `dataqs:write`; without it the panel only says where it
 * stands.
 */
export function DisputeNextStep({
  dispute,
  canWrite,
  onGoToCourt,
}: {
  dispute: DisputeDetail;
  canWrite: boolean;
  /** Takes the user to the court block (its result form). */
  onGoToCourt: () => void;
}) {
  const step = disputeNextStep(dispute);
  const request = dispute.dataqs ?? null;
  const requestType = dataqsRequestType(request);

  let body: ReactNode = <StepBody line={step.line} />;
  if (canWrite) {
    if (step.kind === "upload" && request) {
      body = <UploadAction dispute={dispute} request={request} line={step.line} />;
    } else if (step.kind === "file" && request) {
      body = (
        <div className="flex flex-col gap-3 p-3">
          <StepLine>{step.line}</StepLine>
          <FileAction dispute={dispute} request={request} />
        </div>
      );
    } else if (step.kind === "waiting" && request) {
      body = (
        <StepBody line={step.line}>
          <DecisionActions dispute={dispute} request={request} />
        </StepBody>
      );
    } else if (step.kind === "court") {
      body = (
        <StepBody line={step.line}>
          <Button type="button" variant="outline" className={OUTLINE_BUTTON} onClick={onGoToCourt}>
            Save the court result
          </Button>
        </StepBody>
      );
    } else if (step.kind === "reconsider") {
      body = <ReconsiderAction dispute={dispute} line={step.line} />;
    }
  }

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-line">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 bg-surface-card p-3">
        <h2 className="text-base/6 font-semibold break-words text-label">{step.title}</h2>
        {requestType ? <SafetyToneChip label={requestType} tone="muted" /> : null}
      </div>
      {body}
    </div>
  );
}
