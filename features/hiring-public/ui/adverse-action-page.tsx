"use client";

import { useState, type ComponentType, type ReactNode } from "react";

import type { PublicAgency, PublicNoticePage } from "@/shared/api/generated/models";
import { getApiErrorMessage } from "@/shared/lib";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  IconCheckCircle,
  IconClock,
  IconDownload01,
  IconInfoCircle,
  IconLink03,
  IconMarkerPin01,
  IconPhone,
} from "@/shared/ui/icons";

import {
  isDisputeRefused,
  useAdverseActionNoticeQuery,
  useDisputeNoticeMutation,
  useDownloadNoticePdfMutation,
} from "../hooks/use-adverse-action-notice";
import {
  hadResolvedDispute,
  noticeState,
  phoneHref,
  visibleAgencies,
  websiteHref,
  type NoticeState,
} from "../model/adverse-action";
import {
  AdverseActionDisputeForm,
  AdverseActionDisputeOnFile,
} from "./adverse-action-dispute-card";
import { HiringLinkError } from "./hiring-link-error";
import { PublicCard } from "@/shared/ui/public-page";

/**
 * The candidate's adverse action notice (`/hiring/adverse-actions/{token}`, FCRA):
 * who sent it and when, what it means (a pre-adverse notice is not a decision),
 * the consumer reporting agencies, the notice package PDF and — on a pre-adverse
 * notice inside the waiting period — "Dispute the report". The backend's own
 * texts (`kind_label`, `dispute_instructions`) are shown as they come.
 * Unauthenticated: the `adverse_action` link token is the credential.
 */
export function AdverseActionPage({ token }: { token: string }) {
  const noticeQuery = useAdverseActionNoticeQuery(token);
  const dispute = useDisputeNoticeMutation(token);
  const download = useDownloadNoticePdfMutation(token);
  const [justSent, setJustSent] = useState(false);

  if (noticeQuery.isPending) {
    return (
      <PublicCard className="flex justify-center py-12">
        <Spinner className="size-6 text-label-tertiary" />
      </PublicCard>
    );
  }
  if (noticeQuery.isError) {
    return <HiringLinkError error={noticeQuery.error} onRetry={() => noticeQuery.refetch()} />;
  }

  const page = noticeQuery.data;
  const company = page.company_name || "The company";
  const state = noticeState(page);
  const refused = dispute.isError && isDisputeRefused(dispute.error) ? dispute.error : null;

  return (
    <>
      <PublicCard className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5 md:gap-0">
          <h1 className="text-base leading-5.5 font-semibold text-label md:text-xl md:leading-6.5">
            {page.kind_label}
          </h1>
          <p className="text-[13px] leading-4.5 font-medium text-label-tertiary md:text-sm md:leading-5">
            From {company}
            {page.notice_date ? ` · Sent ${formatDate(page.notice_date)}` : ""}
          </p>
        </div>
        <StateCallout page={page} state={state} company={company} />
        {page.pdf_available ? (
          <Button
            type="button"
            variant="outline"
            disabled={download.isPending}
            onClick={() => download.mutate(page)}
            className="h-11 w-full rounded-xl px-3 sm:w-auto sm:self-start md:h-9"
          >
            {download.isPending ? (
              <Spinner className="size-4" />
            ) : (
              <IconDownload01 className="size-5" />
            )}
            Download the notice (PDF)
          </Button>
        ) : null}
      </PublicCard>

      <AgenciesCard page={page} />

      {page.can_dispute ? (
        <AdverseActionDisputeForm
          company={company}
          isPending={dispute.isPending}
          onSend={(values, onDone) =>
            dispute.mutate(values, {
              onSuccess: () => setJustSent(true),
              onSettled: onDone,
            })
          }
        />
      ) : page.dispute_open ? (
        <AdverseActionDisputeOnFile page={page} company={company} justSent={justSent} />
      ) : refused ? (
        <PublicCard className="flex items-start gap-2 px-4 py-3">
          <IconInfoCircle className="mt-0.5 size-5 shrink-0 text-label-tertiary" />
          <p role="alert" className="text-sm font-medium text-label">
            {getApiErrorMessage(refused, "A dispute can't be sent from this page any more.")}
          </p>
        </PublicCard>
      ) : null}
    </>
  );
}

const CALLOUT_ICON: Record<NoticeState, ComponentType<{ className?: string }>> = {
  waiting: IconClock,
  paused: IconCheckCircle,
  closed: IconInfoCircle,
  final: IconInfoCircle,
};

/** What this notice means for the reader, in plain words — no legal text of our own. */
function StateCallout({
  page,
  state,
  company,
}: {
  page: PublicNoticePage;
  state: NoticeState;
  company: string;
}) {
  const Icon = CALLOUT_ICON[state];
  let title: string;
  let body: ReactNode;

  switch (state) {
    case "waiting":
      title = "No decision has been made yet";
      body = (
        <>
          {company} received a consumer report about you and may decide not to move forward based on
          it. Before any decision is made, you have{" "}
          {page.waiting_until ? (
            <>
              until <span className="text-label">{formatDateTime(page.waiting_until)}</span>
            </>
          ) : (
            "time"
          )}{" "}
          to review the report and dispute anything that is wrong.
          {hadResolvedDispute(page) && page.disputed_at
            ? ` A dispute was recorded on ${formatDate(page.disputed_at)}; ${company} looked into it and the waiting period started again.`
            : null}
        </>
      );
      break;
    case "paused":
      title = "The decision is paused";
      body = `${company} has a dispute on file${
        page.disputed_at ? ` from ${formatDate(page.disputed_at)}` : ""
      } and is not making a decision while it is looked at.`;
      break;
    case "closed":
      title = "The waiting period for this notice is over";
      body =
        "If you have questions about what happens next, reply to the email or text you received.";
      break;
    case "final":
      title = "A decision has been made";
      body = `${company} has made its decision, based in whole or in part on information in a consumer report. You can still get a free copy of your report and dispute it with the agency below.`;
      break;
  }

  return (
    <div className="flex items-start gap-2 rounded-2xl border border-line bg-surface-card px-3 py-2.5">
      <Icon className="mt-0.5 size-5 shrink-0 text-label-tertiary" />
      <div className="flex flex-col gap-0.5">
        <p className="text-sm font-semibold text-label">{title}</p>
        <p className="text-sm font-medium text-label-secondary">{body}</p>
      </div>
    </div>
  );
}

/**
 * The consumer reporting agencies that furnished the reports, then the
 * backend's dispute instructions — they say "(contact details above)" and
 * "with the button below", so they sit between the list and the form.
 */
function AgenciesCard({ page }: { page: PublicNoticePage }) {
  const agencies = visibleAgencies(page.agencies);
  return (
    <PublicCard className="flex flex-col gap-3">
      <h2 className="text-base leading-5.5 font-semibold text-label md:text-xl md:leading-6.5">
        {agencies.length > 1 ? "Consumer reporting agencies" : "Consumer reporting agency"}
      </h2>
      {agencies.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {agencies.map((agency, index) => (
            <AgencyRow key={`${agency.name ?? ""}-${index}`} agency={agency} />
          ))}
        </ul>
      ) : page.pdf_available ? (
        <p className="text-sm font-medium text-label-tertiary">
          The agency&apos;s contact details are in the notice.
        </p>
      ) : null}
      <p className="text-sm font-medium text-label-secondary">{page.dispute_instructions}</p>
    </PublicCard>
  );
}

function AgencyRow({ agency }: { agency: PublicAgency }) {
  return (
    <li className="flex flex-col gap-1.5 rounded-2xl border border-line bg-surface-card px-3 py-2.5">
      {agency.name ? <p className="text-sm font-semibold text-label">{agency.name}</p> : null}
      {agency.address ? (
        <DetailLine icon={IconMarkerPin01}>
          <span className="whitespace-pre-line">{agency.address}</span>
        </DetailLine>
      ) : null}
      {agency.phone ? (
        <DetailLine icon={IconPhone}>
          <a
            href={phoneHref(agency.phone)}
            className="text-label underline-offset-2 hover:underline"
          >
            {agency.phone}
          </a>
        </DetailLine>
      ) : null}
      {agency.website ? (
        <DetailLine icon={IconLink03}>
          <a
            href={websiteHref(agency.website)}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all text-label underline-offset-2 hover:underline"
          >
            {agency.website}
          </a>
        </DetailLine>
      ) : null}
    </li>
  );
}

function DetailLine({
  icon: Icon,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-2 text-sm font-medium text-label-secondary">
      <Icon className="mt-0.5 size-4 shrink-0 text-label-tertiary" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
