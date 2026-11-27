"use client";

import { formatDateTime } from "@/shared/lib/format";
import {
  GridTable,
  gridTableBodyCellClass,
  gridTableHeadCellClass,
  HoverPrefetchLink,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { DetailPageSection } from "@/shared/ui/detail";
import { IconRefreshCw } from "@/shared/ui/icons";

import { useInsuranceDocumentsQuery } from "../../hooks/use-documents";
import { documentKindLabelWithCertificate, isCertificateKind } from "../../lib/certificate";
import {
  documentSourceLabel,
  documentStatusPill,
  insuranceDocumentHref,
  isReadingFresh,
} from "../../lib/documents";
import { coverageKindLabel } from "../../model/types";
import { InsurancePill, SectionLoadError } from "./insurance-pill";

/**
 * Uploaded policy documents, newest first: kind, coverage, export or scan,
 * status, VINs read / auto-matched, uploaded at — each opens its review.
 * Scans still being read are re-read every few seconds by the query; a read
 * past 30 minutes only once a minute, so "Refresh" checks it right away.
 */
export function DocumentsListSection() {
  const documents = useInsuranceDocumentsQuery();
  const rows = documents.data ?? [];
  const longRead = rows.some((doc) => doc.status === "reading" && !isReadingFresh(doc));

  return (
    <DetailPageSection
      title="Documents"
      action={
        longRead ? (
          <Button
            type="button"
            variant="outline"
            className="h-8 rounded-[10px]"
            onClick={() => void documents.refetch()}
            disabled={documents.isFetching}
          >
            <IconRefreshCw className="size-4" aria-hidden="true" />
            Refresh
          </Button>
        ) : undefined
      }
    >
      {documents.isPending ? (
        <Skeleton className="h-32 w-full rounded-xl" />
      ) : documents.isError ? (
        <SectionLoadError
          message="Couldn't load the documents."
          onRetry={() => void documents.refetch()}
        />
      ) : rows.length === 0 ? (
        <p className="text-sm/5 font-medium text-label-tertiary">
          No documents yet. Upload the coverage&apos;s vehicle schedule above.
        </p>
      ) : (
        <GridTable minWidth="min-w-[880px]">
          <colgroup>
            <col className="w-[200px]" />
            <col className="w-[200px]" />
            <col className="w-[90px]" />
            <col className="w-[150px]" />
            <col className="w-[120px]" />
            <col className="w-[190px]" />
          </colgroup>
          <TableHeader className="bg-surface-secondary">
            <TableRow>
              <TableHead className={gridTableHeadCellClass}>Document</TableHead>
              <TableHead className={gridTableHeadCellClass}>Coverage</TableHead>
              <TableHead className={gridTableHeadCellClass}>Source</TableHead>
              <TableHead className={gridTableHeadCellClass}>Status</TableHead>
              <TableHead className={gridTableHeadCellClass}>VINs read / matched</TableHead>
              <TableHead className={gridTableHeadCellClass}>Uploaded</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((doc) => (
              <TableRow key={doc.uuid}>
                <TableCell className={gridTableBodyCellClass}>
                  <HoverPrefetchLink
                    href={insuranceDocumentHref(doc.uuid)}
                    className="flex min-w-0 flex-col py-1 hover:underline"
                  >
                    <span className="truncate font-semibold text-primary">
                      {documentKindLabelWithCertificate(doc.kind)}
                    </span>
                    {doc.file_name ? (
                      <span className="truncate text-xs/4 text-label-tertiary">
                        {doc.file_name}
                      </span>
                    ) : null}
                  </HoverPrefetchLink>
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  <span className="block truncate">
                    {doc.coverage
                      ? `${coverageKindLabel(doc.coverage.kind)} · ${doc.coverage.insurer}`
                      : "—"}
                  </span>
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  {documentSourceLabel(doc.source)}
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  <span className="inline-flex items-center gap-1.5">
                    {doc.status === "reading" ? (
                      <Spinner className="size-3.5 text-label-tertiary" />
                    ) : null}
                    <InsurancePill pill={documentStatusPill(doc.status, doc.review)} />
                  </span>
                  {doc.status === "reading" && !isReadingFresh(doc) ? (
                    <span className="block truncate text-xs/4 text-label-tertiary">
                      Over 30 min — checked every minute
                    </span>
                  ) : null}
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  {doc.status === "reading" || isCertificateKind(doc.kind)
                    ? "—"
                    : `${doc.vins_read} / ${doc.vins_auto_matched}`}
                </TableCell>
                <TableCell className={gridTableBodyCellClass}>
                  {formatDateTime(doc.uploaded_at)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </GridTable>
      )}
    </DetailPageSection>
  );
}
