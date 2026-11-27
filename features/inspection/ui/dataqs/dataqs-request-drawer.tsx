"use client";

import { useState } from "react";

import type { DataQsRequestRead } from "@/shared/api/generated/models";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { ResponsiveDetailShell } from "@/shared/ui/detail-shell";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import {
  IconArrowNarrowRight,
  IconArrowNarrowUpRight,
  IconCheck,
  IconDownload01,
  IconRefreshCw,
} from "@/shared/ui/icons";

import { useDataQsRequestQuery, useOpenDataQsPackage } from "../../hooks/use-dataqs";
import { dataqsGroundsLabel, dataqsPackageBlocker, isDataQsDraft } from "../../lib/dataqs";
import { DataQsDraftDetails } from "./dataqs-draft-details";
import { DataQsEvidenceList } from "./dataqs-evidence-list";
import { DataQsFiledDialog } from "./dataqs-filed-dialog";
import { DataQsNarrative } from "./dataqs-narrative";
import { DataQsOutcomeDialog } from "./dataqs-outcome-dialog";
import { DataQsStatusPill } from "./dataqs-status-pill";
import { ScopedLink } from "@/shared/ui";

const DATAQS_SITE = "https://dataqs.fmcsa.dot.gov/";

export type DataQsRequestDrawerProps = {
  /** The request to show; null = closed. */
  requestUuid: string | null;
  onClose: () => void;
};

/**
 * One DataQs request (§33): where it stands, the draft (record vs FMCSA, the
 * contested violations, warnings and hints, the correction, the request text —
 * editable while a draft), the attachments and missing evidence, the package
 * (a ZIP) and the link to DataQs. Staff file by hand, then "Mark as filed" and
 * "Record the outcome" (`dataqs:write`).
 */
export function DataQsRequestDrawer({ requestUuid, onClose }: DataQsRequestDrawerProps) {
  const isMobile = useIsMobile();
  const { data: request, isLoading, refetch } = useDataQsRequestQuery(requestUuid);

  return (
    <ResponsiveDetailShell
      isMobile={isMobile}
      open={requestUuid !== null}
      onCloseAction={onClose}
      sheetAriaTitle="DataQs request"
      sheetShowClose={false}
      sheetOverlay
      sheetClassName="!w-full bg-surface p-0 gap-0 sm:!w-[560px] sm:!max-w-[560px] flex flex-col overflow-hidden"
      sheetBodyClassName="flex min-h-0 flex-1 flex-col"
      drawerBodyClassName="flex flex-col p-0"
    >
      <header className="flex h-[54px] shrink-0 items-center justify-between gap-3 border-b border-line px-4">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="truncate text-xl/8 font-medium text-label">DataQs request</h2>
          {request ? <DataQsStatusPill status={request.status} /> : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 cursor-pointer text-base font-medium text-status-red"
        >
          Close
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        {request ? (
          // Cached data stays on screen even when a background refetch failed.
          <DataQsRequestBody key={request.uuid} request={request} />
        ) : isLoading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-40 w-full rounded-xl" />
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>
        ) : (
          <CompactErrorFallback
            message="Couldn't load the DataQs request."
            onRetry={() => void refetch()}
          />
        )}
      </div>
    </ResponsiveDetailShell>
  );
}

function DataQsRequestBody({ request }: { request: DataQsRequestRead }) {
  const canWrite = useCan(PERMISSIONS.DATAQS_WRITE);
  const pkg = useOpenDataQsPackage();
  const [filedOpen, setFiledOpen] = useState(false);
  const [outcomeOpen, setOutcomeOpen] = useState(false);
  // A text PATCH doesn't rebuild the stored package: after the text is saved the
  // next download asks for a rebuild, so the ZIP carries the new text.
  const [textChangedSincePackage, setTextChangedSincePackage] = useState(false);
  const draft = request.draft ?? null;
  const blocker = dataqsPackageBlocker(request);
  const opening = pkg.pendingUuid === request.uuid;
  const isDraft = isDataQsDraft(request);

  const download = async (rebuild: boolean) => {
    const built = await pkg.open(request.uuid, rebuild || textChangedSincePackage);
    if (built) setTextChangedSincePackage(false);
  };

  return (
    <>
      <div className="flex flex-col gap-1">
        <p className="text-base font-semibold text-label">{dataqsGroundsLabel(request.grounds)}</p>
        <p className="text-sm text-label-secondary">
          {[
            request.request_type,
            draft?.reviewer ? `Reviewed by ${draft.reviewer}` : null,
            request.request_kind === "reconsideration" ? "Reconsideration" : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <dl className="mt-1 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <Fact label="DataQs no." value={request.dataqs_request_number || "—"} />
          <Fact label="Filed" value={formatDate(request.filed_at)} />
          <Fact label="Resolved" value={formatDate(request.resolved_at)} />
          <Fact
            label="Drafted"
            value={`${formatDateTime(request.created_at)}${
              request.created_by?.full_name ? ` · ${request.created_by.full_name}` : ""
            }`}
          />
          {request.dispute_number ? <Fact label="Dispute" value={request.dispute_number} /> : null}
        </dl>
        {request.notes ? (
          <p className="mt-1 text-sm whitespace-pre-line text-label">
            <span className="text-label-tertiary">What happened: </span>
            {request.notes}
          </p>
        ) : null}
        {request.outcome_notes ? (
          <p className="text-sm whitespace-pre-line text-label">
            <span className="text-label-tertiary">Outcome: </span>
            {request.outcome_notes}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            className="h-9 gap-1.5 rounded-[10px] px-3"
            disabled={Boolean(blocker) || opening}
            onClick={() => void download(false)}
          >
            {opening ? (
              <Spinner className="size-4" />
            ) : (
              <IconDownload01 className="size-4" aria-hidden />
            )}
            Download package (ZIP)
          </Button>
          {request.package_ready ? (
            <Button
              variant="outline"
              className="h-9 gap-1.5 rounded-[10px] px-3"
              disabled={Boolean(blocker) || opening}
              onClick={() => void download(true)}
            >
              <IconRefreshCw className="size-4" aria-hidden />
              Rebuild
            </Button>
          ) : null}
          <Button asChild variant="outline" className="h-9 gap-1.5 rounded-[10px] px-3">
            <a href={draft?.dataqs_url || DATAQS_SITE} target="_blank" rel="noopener noreferrer">
              Open DataQs
              <IconArrowNarrowUpRight className="size-4" aria-hidden />
            </a>
          </Button>
          {/* A dispute-backed request: its Safety › Disputes page (court case, files, history). */}
          {request.dispute_uuid ? (
            <Button asChild variant="outline" className="h-9 gap-1.5 rounded-[10px] px-3">
              <ScopedLink href={`/safety/disputes/${request.dispute_uuid}`}>
                Open the dispute
                <IconArrowNarrowRight className="size-4" aria-hidden />
              </ScopedLink>
            </Button>
          ) : null}
        </div>
        <p className="text-xs/5 text-label-tertiary">
          {blocker ??
            "The ZIP holds request.pdf, request-text.txt and the inspection report files. Each download link expires soon after; download again for a fresh one."}
        </p>
        {canWrite ? (
          <div className="flex flex-wrap items-center gap-2">
            {isDraft ? (
              <Button
                variant="outline"
                className="h-9 gap-1.5 rounded-[10px] px-3"
                // Filing waits on the missing files too; the blocker line above says which.
                disabled={Boolean(blocker)}
                title={blocker ?? undefined}
                onClick={() => setFiledOpen(true)}
              >
                <IconCheck className="size-4" aria-hidden />
                Mark as filed
              </Button>
            ) : (
              <Button
                variant="outline"
                className="h-9 rounded-[10px] px-3"
                onClick={() => setOutcomeOpen(true)}
              >
                Record the outcome
              </Button>
            )}
          </div>
        ) : null}
      </div>

      <DataQsEvidenceList request={request} canWrite={canWrite} />

      {draft ? <DataQsDraftDetails draft={draft} /> : null}

      <DataQsNarrative
        key={request.uuid}
        request={request}
        canWrite={canWrite}
        onTextSaved={() => setTextChangedSincePackage(true)}
      />

      {canWrite ? (
        <>
          <DataQsFiledDialog open={filedOpen} onOpenChange={setFiledOpen} request={request} />
          <DataQsOutcomeDialog open={outcomeOpen} onOpenChange={setOutcomeOpen} request={request} />
        </>
      ) : null}
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 gap-2">
      <dt className="w-20 shrink-0 text-label-tertiary">{label}</dt>
      <dd className="min-w-0 truncate text-label">{value}</dd>
    </div>
  );
}
