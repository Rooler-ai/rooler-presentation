"use client";

import { useState } from "react";
import { isAxiosError } from "axios";

import type { InsuranceDocumentDetail } from "@/shared/api/generated/models";
import { downloadStoredFile, logger } from "@/shared/lib";
import { formatDateTime } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DetailPageHeader,
  RoolerLoader,
  showApiErrorToast,
  WizardStepBar,
  type WizardStep,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import {
  IconAlertTriangle,
  IconCheckCircle,
  IconDownload01,
  IconRefreshCw,
} from "@/shared/ui/icons";

import { useCoveragesQuery } from "../hooks/use-coverages";
import { useInsuranceDocumentQuery } from "../hooks/use-documents";
import { documentKindLabelWithCertificate, isCertificateKind } from "../lib/certificate";
import {
  documentSourceLabel,
  documentStatusPill,
  insuranceDocumentsHref,
  isReadingFresh,
  readSync,
} from "../lib/documents";
import type { EntryDecisionDraft } from "../lib/documents-form";
import { coverageKindLabel } from "../model/types";
import { CertificateDocumentSection } from "./add-coverage/certificate-document-section";
import { AddEntryDialog } from "./documents/add-entry-dialog";
import { ConfirmDocumentSection } from "./documents/confirm-document-section";
import { EntriesSection } from "./documents/entries-section";
import { InsurancePill, SectionLoadError } from "./documents/insurance-pill";
import { ReviewSummary } from "./documents/review-summary";
import { SyncSummary } from "./documents/sync-summary";

const STEPS: readonly WizardStep[] = [
  { key: "upload", label: "Uploaded" },
  { key: "read", label: "Read" },
  { key: "review", label: "Review" },
  { key: "confirm", label: "Confirmed" },
];

const currentStep = (doc: InsuranceDocumentDetail): string => {
  if (doc.status === "reading") return "upload";
  if (doc.status === "confirmed") return "confirm";
  if (doc.status === "unreadable") return "upload";
  return doc.review.needs_review ? "read" : "review";
};

/**
 * One policy document's review (`/fleet/insurance/documents/{uuid}`, guide 06):
 * the status (a scan still reading, or unreadable with why and "add the VINs
 * by hand"), the review summary, the VIN lines with their batched decisions,
 * a VIN typed by hand, and the confirm of the terms and the list — then the
 * schedule check's result. While the scan is read every write answers 409, so
 * the actions are off until it ends. Reading needs `fleet_insurance:read`;
 * without it the page says so instead of waiting on a query that never runs.
 */
export function InsuranceDocumentReview({ documentUuid }: { documentUuid: string }) {
  const canRead = useCan(PERMISSIONS.FLEET_INSURANCE_READ);
  if (!canRead) {
    return (
      <div className="flex flex-col gap-1">
        <DetailPageHeader title="Policy document" backHref={insuranceDocumentsHref()} />
        <div className="bg-surface p-4">
          <p className="text-sm/5 font-medium text-label-secondary">
            You don&apos;t have access to policy documents. Ask an admin for the fleet insurance
            read permission.
          </p>
        </div>
      </div>
    );
  }
  return <DocumentReview documentUuid={documentUuid} />;
}

function DocumentReview({ documentUuid }: { documentUuid: string }) {
  const document = useInsuranceDocumentQuery(documentUuid);
  const coveragesQuery = useCoveragesQuery();
  const canManage = useCan(PERMISSIONS.FLEET_INSURANCE_MANAGE);
  const [drafts, setDrafts] = useState<Record<string, EntryDecisionDraft>>({});
  const [addOpen, setAddOpen] = useState(false);
  const [opening, setOpening] = useState(false);
  const backHref = insuranceDocumentsHref();

  if (document.isPending) {
    return (
      <div className="flex min-h-[320px] items-center justify-center bg-surface">
        <RoolerLoader caption="Loading the document…" />
      </div>
    );
  }

  if (document.isError || !document.data) {
    const notFound = isAxiosError(document.error) && document.error.response?.status === 404;
    return (
      <div className="flex flex-col gap-1">
        <DetailPageHeader title="Policy document" backHref={backHref} />
        <div className="bg-surface p-4">
          {notFound ? (
            <p className="text-sm/5 font-medium text-label-secondary">
              This document doesn&apos;t exist, or it belongs to another company.
            </p>
          ) : (
            <SectionLoadError
              message="Couldn't load the document."
              onRetry={() => void document.refetch()}
            />
          )}
        </div>
      </div>
    );
  }

  const doc = document.data;
  const coverages = coveragesQuery.data ?? [];
  const reading = doc.status === "reading";
  // Writes allowed: the manage permission, not reading, not confirmed (a
  // confirmed document is final — guide 06; see EntriesSection's `canEdit`).
  const canEdit = canManage && !reading && doc.status !== "confirmed";
  // A certificate carries coverage lines, not VINs: no entries, schedule check or match rate.
  const isCertificate = isCertificateKind(doc.kind);
  const takesEntries = doc.kind !== "declarations" && !isCertificate;
  const sync = readSync(doc.sync);
  const refetch = () => void document.refetch();

  const openFile = async () => {
    if (!doc.file_uuid) return;
    setOpening(true);
    try {
      await downloadStoredFile(doc.file_uuid);
    } catch (error) {
      logger.captureException(error, { source: "fleet-insurance/document-review/open-file" });
      showApiErrorToast(error, "Couldn't open the file.");
    } finally {
      setOpening(false);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <DetailPageHeader
        title={documentKindLabelWithCertificate(doc.kind)}
        backHref={backHref}
        statusSlot={<InsurancePill pill={documentStatusPill(doc.status, doc.review)} />}
      >
        {doc.file_uuid ? (
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={() => void openFile()}
            disabled={opening}
          >
            {opening ? (
              <Spinner className="size-4" />
            ) : (
              <IconDownload01 className="size-4" aria-hidden="true" />
            )}
            {doc.file_name ?? "Open file"}
          </Button>
        ) : null}
      </DetailPageHeader>

      <div className="flex flex-col gap-3 bg-surface px-4 py-3">
        <WizardStepBar steps={STEPS} current={currentStep(doc)} label="Document progress" />
        <p className="text-sm/5 font-medium text-label-secondary">
          {documentSourceLabel(doc.source)} · uploaded {formatDateTime(doc.uploaded_at)}
          {doc.coverage
            ? ` · ${coverageKindLabel(doc.coverage.kind)}, ${doc.coverage.insurer}${doc.coverage.policy_number ? ` ${doc.coverage.policy_number}` : ""}`
            : " · no coverage named"}
        </p>
        <StatusBlock
          doc={doc}
          canAddByHand={canEdit && takesEntries}
          onAddByHand={() => setAddOpen(true)}
          onRefresh={refetch}
          isRefreshing={document.isFetching}
        />
      </div>

      {reading ? null : isCertificate ? (
        <ReportingBoundary name="fleet-insurance/document-review/certificate" variant="compact">
          <CertificateDocumentSection doc={doc} canEdit={canEdit} onStillReading={refetch} />
        </ReportingBoundary>
      ) : (
        <>
          {doc.status !== "unreadable" ? (
            <ReportingBoundary name="fleet-insurance/document-review/summary" variant="compact">
              <ReviewSummary doc={doc} />
            </ReportingBoundary>
          ) : null}

          {takesEntries || (doc.entries?.length ?? 0) > 0 ? (
            <ReportingBoundary name="fleet-insurance/document-review/entries" variant="compact">
              <EntriesSection
                doc={doc}
                canEdit={canEdit}
                drafts={drafts}
                setDrafts={setDrafts}
                onAddByHand={takesEntries ? () => setAddOpen(true) : undefined}
                onStillReading={refetch}
              />
            </ReportingBoundary>
          ) : null}

          {doc.status === "extracted" ? (
            <ReportingBoundary name="fleet-insurance/document-review/confirm" variant="compact">
              <ConfirmDocumentSection
                doc={doc}
                coverages={coverages}
                canEdit={canEdit}
                pendingDecisions={Object.keys(drafts).length}
                onStillReading={refetch}
              />
            </ReportingBoundary>
          ) : null}

          {sync.length > 0 ? <SyncSummary sync={sync} coverages={coverages} /> : null}
        </>
      )}

      {takesEntries ? (
        <AddEntryDialog
          doc={doc}
          open={addOpen}
          onOpenChange={setAddOpen}
          onStillReading={refetch}
        />
      ) : null}
    </div>
  );
}

function StatusBlock({
  doc,
  canAddByHand,
  onAddByHand,
  onRefresh,
  isRefreshing,
}: {
  doc: InsuranceDocumentDetail;
  canAddByHand: boolean;
  onAddByHand: () => void;
  onRefresh: () => void;
  isRefreshing: boolean;
}) {
  if (doc.status === "reading") {
    const fresh = isReadingFresh(doc);
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-secondary p-3">
        <div className="flex items-start gap-2.5">
          {fresh ? (
            <Spinner className="mt-0.5 size-4 shrink-0 text-label-secondary" />
          ) : (
            <IconAlertTriangle
              className="mt-0.5 size-4 shrink-0 text-accent-orange"
              aria-hidden="true"
            />
          )}
          <div className="flex flex-col">
            <p className="text-sm/5 font-semibold text-label">
              {fresh ? "Reading the scan…" : "Still reading after 30 minutes"}
            </p>
            <p className="text-sm/5 font-medium text-label-tertiary">
              {fresh
                ? "A multi-page scan takes a few minutes. This page updates by itself — you can leave it."
                : "It's checked again every minute until the read ends — or refresh now."}
            </p>
          </div>
        </div>
        {fresh ? null : (
          <Button
            type="button"
            variant="outline"
            className="h-8 rounded-[10px]"
            onClick={onRefresh}
            disabled={isRefreshing}
          >
            <IconRefreshCw className="size-4" aria-hidden="true" />
            Refresh
          </Button>
        )}
      </div>
    );
  }

  if (doc.status === "unreadable") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent-red p-3">
        <div className="flex items-start gap-2.5">
          <IconAlertTriangle
            className="mt-0.5 size-4 shrink-0 text-accent-red"
            aria-hidden="true"
          />
          <div className="flex flex-col">
            <p className="text-sm/5 font-semibold text-label">The file couldn&apos;t be read</p>
            <p className="text-sm/5 font-medium text-label-secondary">
              {doc.error ?? "The file is kept: add the vehicles by hand."}
            </p>
          </div>
        </div>
        {canAddByHand ? (
          <Button type="button" className="h-8 rounded-[10px]" onClick={onAddByHand}>
            Add VINs by hand
          </Button>
        ) : null}
      </div>
    );
  }

  if (doc.status === "confirmed") {
    return (
      <div className="flex items-center gap-2 text-sm/5 font-medium text-label-secondary">
        <IconCheckCircle className="size-4 text-accent-green" aria-hidden="true" />
        Confirmed {formatDateTime(doc.confirmed_at)}
      </div>
    );
  }

  return null;
}
