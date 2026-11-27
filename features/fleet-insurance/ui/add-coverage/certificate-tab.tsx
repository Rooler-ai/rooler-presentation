"use client";

import { useCallback, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { isAxiosError } from "axios";

import type { ConfirmedCoverage } from "@/shared/api/generated/models";
import { formatDateTime } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { ReportingBoundary } from "@/shared/ui/error-boundary";

import { useCanReadCoverages, useCoveragesQuery } from "../../hooks/use-coverages";
import { useInsuranceDocumentQuery } from "../../hooks/use-documents";
import { COVERAGES_NO_ACCESS_HINT } from "../../lib/coverages";
import { insuranceDocumentHref } from "../../lib/documents";
import { SectionLoadError } from "../documents/insurance-pill";
import { CertificateResult } from "./certificate-result";
import { CertificateReviewForm } from "./certificate-review-form";
import { CertificateReading, CertificateUnreadable, StatusCard } from "./certificate-status";
import { CertificateUpload } from "./certificate-upload";
import { ScopedLink, useScopedRouter } from "@/shared/ui";

/** The uploaded certificate, kept in the URL so a reload resumes the read / review. */
const DOCUMENT_PARAM = "document";
/** The Add coverage page's tab param — "Enter it manually instead" switches to it. */
const MODE_PARAM = "mode";

/**
 * "Upload COI" tab of Add coverage (guide 06, "Certificates (ACORD 25)"):
 * upload the certificate → "Reading the certificate…" (polled) → review every
 * coverage line it carries → "Save coverages" → what was created / updated.
 * An unreadable certificate offers the manual tab. The switcher sits at the
 * top of the card, as on the create-load page.
 */
export function CertificateTab({
  switcher,
  onEnterManually,
  backHref,
}: {
  switcher?: ReactNode;
  /** Leaves for typing it in; without it the tab sets `?mode=manual`. */
  onEnterManually?: () => void;
  /** "Back to policies"; defaults to the Policies tab. */
  backHref?: string;
}) {
  const router = useScopedRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const documentUuid = searchParams.get(DOCUMENT_PARAM) ?? "";

  const replaceParams = useCallback(
    (edit: (params: URLSearchParams) => void) => {
      const params = new URLSearchParams(searchParams.toString());
      edit(params);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams],
  );
  const setDocument = useCallback(
    (uuid: string | null) =>
      replaceParams((params) => {
        if (uuid) params.set(DOCUMENT_PARAM, uuid);
        else params.delete(DOCUMENT_PARAM);
      }),
    [replaceParams],
  );
  const enterManually = useCallback(() => {
    if (onEnterManually) {
      setDocument(null);
      onEnterManually();
      return;
    }
    replaceParams((params) => {
      params.delete(DOCUMENT_PARAM);
      params.set(MODE_PARAM, "manual");
    });
  }, [onEnterManually, replaceParams, setDocument]);

  return (
    <div className="flex w-full flex-col items-start gap-4 rounded-2xl border border-line bg-surface-card px-4 py-6 sm:px-8 lg:px-[60px]">
      {switcher}
      <ReportingBoundary name="fleet-insurance/add-coverage/certificate" variant="compact">
        {documentUuid ? (
          <CertificateDocument
            key={documentUuid}
            documentUuid={documentUuid}
            backHref={backHref ?? `/fleet/insurance?tab=policies`}
            onStartOver={() => setDocument(null)}
            onEnterManually={enterManually}
          />
        ) : (
          <CertificateUploadStep onUploaded={setDocument} />
        )}
      </ReportingBoundary>
    </div>
  );
}

function CertificateUploadStep({ onUploaded }: { onUploaded: (uuid: string) => void }) {
  const canManage = useCan(PERMISSIONS.FLEET_INSURANCE_MANAGE);
  return <CertificateUpload canManage={canManage} onUploaded={onUploaded} />;
}

/** One uploaded certificate, from `?document=`: reading → review → saved. */
function CertificateDocument({
  documentUuid,
  backHref,
  onStartOver,
  onEnterManually,
}: {
  documentUuid: string;
  backHref: string;
  onStartOver: () => void;
  onEnterManually: () => void;
}) {
  const canRead = useCan(PERMISSIONS.FLEET_INSURANCE_READ);
  const canManage = useCan(PERMISSIONS.FLEET_INSURANCE_MANAGE);
  const document = useInsuranceDocumentQuery(documentUuid);
  const [saved, setSaved] = useState<ConfirmedCoverage[] | null>(null);

  if (saved) {
    return (
      <CertificateResult coverages={saved} backHref={backHref} onUploadAnother={onStartOver} />
    );
  }

  if (!canRead) {
    return (
      <p className="text-sm/5 font-medium text-label-secondary">
        You don&apos;t have access to insurance documents. Ask an admin for the fleet insurance
        permissions.
      </p>
    );
  }

  if (document.isPending) {
    return (
      <div className="flex w-full items-center justify-center gap-2 py-10 text-sm/5 font-medium text-label-secondary">
        <Spinner className="size-4" />
        Loading the certificate…
      </div>
    );
  }

  if (document.isError || !document.data) {
    const notFound = isAxiosError(document.error) && document.error.response?.status === 404;
    return notFound ? (
      <StatusCard
        tone="warn"
        icon={null}
        title="This certificate isn't here"
        text="It doesn't exist, or it belongs to another company."
        actions={
          <Button type="button" className="h-8 rounded-[10px]" onClick={onStartOver}>
            Upload a certificate
          </Button>
        }
      />
    ) : (
      <div className="w-full">
        <SectionLoadError
          message="Couldn't load the certificate."
          onRetry={() => void document.refetch()}
        />
      </div>
    );
  }

  const doc = document.data;
  switch (doc.status) {
    case "reading":
      return (
        <CertificateReading
          doc={doc}
          onRefresh={() => void document.refetch()}
          isRefreshing={document.isFetching}
          onStartOver={onStartOver}
        />
      );
    case "unreadable":
      return (
        <CertificateUnreadable
          error={doc.error}
          onEnterManually={onEnterManually}
          onStartOver={onStartOver}
        />
      );
    case "confirmed":
      // Opened again later: what the save wrote, from the document itself.
      return (
        <CertificateResult
          coverages={doc.confirmed_coverages}
          title="This certificate is already saved"
          note={`Its coverages were saved ${formatDateTime(doc.confirmed_at)}.`}
          backHref={backHref}
          onUploadAnother={onStartOver}
          extraActions={
            <Button type="button" variant="outline" className="h-9 rounded-xl" asChild>
              <ScopedLink href={insuranceDocumentHref(doc.uuid)}>Open the document</ScopedLink>
            </Button>
          }
        />
      );
    default:
      return (
        <CertificateReview
          doc={doc}
          canEdit={canManage}
          onSaved={setSaved}
          onStillReading={() => void document.refetch()}
          onEnterManually={onEnterManually}
        />
      );
  }
}

/**
 * The review once the coverages are known — "Writes to" needs them. Without
 * `claim:read` the review still works and the backend matches on save.
 */
export function CertificateReview({
  doc,
  canEdit,
  onSaved,
  onStillReading,
  onEnterManually,
}: {
  doc: Parameters<typeof CertificateReviewForm>[0]["doc"];
  canEdit: boolean;
  onSaved: (confirmed: ConfirmedCoverage[]) => void;
  onStillReading: () => void;
  onEnterManually?: () => void;
}) {
  const canReadCoverages = useCanReadCoverages();
  const coverages = useCoveragesQuery();

  if (canReadCoverages && coverages.isPending) {
    return (
      <div className="flex w-full items-center justify-center gap-2 py-10 text-sm/5 font-medium text-label-secondary">
        <Spinner className="size-4" />
        Loading your coverages…
      </div>
    );
  }
  if (canReadCoverages && coverages.isError) {
    return (
      <div className="w-full">
        <SectionLoadError
          message="Couldn't load your coverages."
          onRetry={() => void coverages.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-3">
      {canReadCoverages ? null : (
        <p className="text-sm/5 font-medium text-label-tertiary">{COVERAGES_NO_ACCESS_HINT}</p>
      )}
      <CertificateReviewForm
        doc={doc}
        coverages={canReadCoverages ? (coverages.data ?? []) : null}
        canEdit={canEdit}
        onSaved={onSaved}
        onStillReading={onStillReading}
      />
      {onEnterManually ? (
        <button
          type="button"
          onClick={onEnterManually}
          className="self-start text-sm/5 font-semibold text-primary hover:underline"
        >
          Something&apos;s wrong with what was read? Enter it manually instead
        </button>
      ) : null}
    </div>
  );
}
