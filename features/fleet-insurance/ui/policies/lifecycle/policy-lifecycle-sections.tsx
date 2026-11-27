"use client";

import { useState, type ReactNode } from "react";

import type { PolicyRead } from "@/shared/api/generated/models";
import { downloadStoredFile, logger } from "@/shared/lib";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import {
  copyToClipboardWithToast,
  InfoGrid,
  ScopedLink,
  showApiErrorToast,
  type InfoGridItem,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DetailPageSection } from "@/shared/ui/detail";
import { IconAlertTriangle, IconCopy06, IconDownload01 } from "@/shared/ui/icons";

import { usePolicyUserName } from "../../../hooks/use-policy-lifecycle";
import { MONTH_LABELS, REPORT_BASIS_LABEL, REPORT_FREQUENCY_LABEL } from "../../../lib/coverages";
import { parseLossRunDrafts, type LossRunDraft } from "./lifecycle-forms";

const Wrap = ({ children }: { children: ReactNode }) => (
  <span className="block break-words whitespace-normal">{children}</span>
);

const recipientLine = (policy: PolicyRead): string =>
  policy.report_recipient_email ||
  policy.notice_contact_email ||
  policy.notice_contact_name ||
  "The coverage's claims email";

/** The policy's reporting setup; nothing while it doesn't report. */
export function PolicyReportingSummary({ policy }: { policy: PolicyRead }) {
  if (policy.report_frequency === "none") return null;
  const basis = policy.report_basis ? REPORT_BASIS_LABEL[policy.report_basis] : undefined;
  const lists = [
    policy.report_include_drivers ? "Drivers" : null,
    policy.report_include_trailers ? "Trailers" : null,
  ].filter(Boolean);
  const items: InfoGridItem[] = [
    {
      label: "Report",
      value: [REPORT_FREQUENCY_LABEL[policy.report_frequency] ?? policy.report_frequency, basis]
        .filter(Boolean)
        .join(" "),
    },
    { label: "Due", value: `Day ${policy.report_due_day} of the next month` },
    { label: "Sent to", value: <Wrap>{recipientLine(policy)}</Wrap> },
    { label: "Lists included", value: lists.length ? lists.join(", ") : "None" },
    {
      label: "Audit month",
      value: policy.audit_month ? MONTH_LABELS[policy.audit_month - 1] : "Not set",
    },
    {
      label: "Unit notices",
      value: policy.send_automatically ? "Sent automatically" : "Sent by hand",
    },
  ];
  return (
    <DetailPageSection title="Reporting">
      <InfoGrid items={items} />
    </DetailPageSection>
  );
}

function CancellationFileButton({ fileUuid }: { fileUuid: string }) {
  const [opening, setOpening] = useState(false);
  const open = async () => {
    setOpening(true);
    try {
      await downloadStoredFile(fileUuid);
    } catch (error) {
      logger.captureException(error, { source: "fleet-insurance/policy-cancellation/open-file" });
      showApiErrorToast(error, "Couldn't open the file.");
    } finally {
      setOpening(false);
    }
  };
  return (
    <Button
      type="button"
      variant="outline"
      className="h-9 w-fit rounded-[10px]"
      disabled={opening}
      onClick={() => void open()}
    >
      <IconDownload01 className="size-4" aria-hidden="true" />
      Download the notice
    </Button>
  );
}

/** The recorded notice of cancellation and/or what FMCSA shows; nothing when neither exists. */
export function PolicyCancellationSection({ policy }: { policy: PolicyRead }) {
  const {
    cancellation_effective_on: endsOn,
    cancellation_reason: reason,
    cancellation_file_uuid: fileUuid,
    cancellation_recorded_at: recordedAt,
    fmcsa_cancellation_on: fmcsaOn,
  } = policy;
  if (!endsOn && !fmcsaOn) return null;
  const items: InfoGridItem[] = endsOn
    ? [
        { label: "The coverage ends on", value: formatDate(endsOn) },
        { label: "Recorded", value: recordedAt ? formatDateTime(recordedAt) : undefined },
        { label: "Reason", value: reason ? <Wrap>{reason}</Wrap> : undefined, span: "full" },
      ]
    : [];
  return (
    <DetailPageSection title="Cancellation">
      <div className="flex flex-col gap-3">
        {fmcsaOn ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-accent-orange/40 bg-accent-orange/5 px-3 py-2"
          >
            <IconAlertTriangle
              className="mt-0.5 size-4 shrink-0 text-accent-orange"
              aria-hidden="true"
            />
            <p className="text-sm/5 font-medium text-label">
              FMCSA shows a cancellation on {formatDate(fmcsaOn)}.
              {endsOn ? null : " No notice of cancellation is recorded here."}
            </p>
          </div>
        ) : null}
        {items.length ? <InfoGrid items={items} /> : null}
        {fileUuid ? <CancellationFileButton fileUuid={fileUuid} /> : null}
      </div>
    </DetailPageSection>
  );
}

function DraftLine({
  label,
  value,
  copyTitle,
  multiline,
}: {
  label: string;
  value: string;
  copyTitle: string;
  multiline?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm/5 font-medium text-label-tertiary">{label}</span>
        <span
          className={
            multiline
              ? "text-sm/5 font-medium break-words whitespace-pre-wrap text-label"
              : "text-sm/5 font-medium break-words text-label"
          }
        >
          {value}
        </span>
      </div>
      <button
        type="button"
        aria-label={`Copy ${copyTitle}`}
        onClick={() => void copyToClipboardWithToast(value, copyTitle)}
        className="shrink-0 text-label-secondary hover:text-label"
      >
        <IconCopy06 className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function LossRunDraftCard({ draft }: { draft: LossRunDraft }) {
  const to = draft.to.join(", ");
  const addressee = draft.addressedTo === "agent" ? (draft.agent ?? "the agent") : draft.insurer;
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
      <span className="text-sm/5 font-semibold text-label">
        {draft.insurer}
        {draft.policyNumbers.length ? ` · ${draft.policyNumbers.join(", ")}` : ""}
      </span>
      {to ? (
        <DraftLine label={`To (${addressee})`} value={to} copyTitle="Recipients" />
      ) : (
        <p className="text-sm/5 font-medium text-accent-orange">
          No email on file for {addressee}. Find the address before sending.
        </p>
      )}
      <DraftLine label="Subject" value={draft.subject} copyTitle="Subject" />
      <DraftLine label="Message" value={draft.body} copyTitle="Message" multiline />
    </div>
  );
}

/** The renewal checklist opened before the policy expires; nothing until it opens. */
export function PolicyRenewalSection({ policy }: { policy: PolicyRead }) {
  const renewal = policy.renewal;
  const ownerName = usePolicyUserName(renewal?.owner_uuid);
  if (!renewal) return null;
  const drafts = parseLossRunDrafts(renewal.loss_run_requests);
  const items: InfoGridItem[] = [
    { label: "Checklist opened", value: formatDate(renewal.opens_on) },
    ...(ownerName ? [{ label: "Owner", value: ownerName }] : []),
    ...(renewal.task_uuid
      ? [
          {
            label: "Task",
            value: (
              <ScopedLink
                href={`/task-board?task=${renewal.task_uuid}`}
                className="text-accent-blue hover:underline"
              >
                Open the renewal task
              </ScopedLink>
            ),
          },
        ]
      : []),
  ];
  return (
    <DetailPageSection title="Renewal">
      <div className="flex flex-col gap-3">
        <InfoGrid items={items} />
        {drafts.length ? (
          <div className="flex flex-col gap-2">
            <div className="flex flex-col gap-0.5">
              <h3 className="text-sm/5 font-semibold text-label">Loss-run requests</h3>
              <p className="text-sm/5 font-medium text-label-secondary">
                These are drafts. Rooler doesn&apos;t send them: copy each one into your own email.
              </p>
            </div>
            {drafts.map((draft) => (
              <LossRunDraftCard key={draft.insurer || draft.subject} draft={draft} />
            ))}
          </div>
        ) : null}
      </div>
    </DetailPageSection>
  );
}
