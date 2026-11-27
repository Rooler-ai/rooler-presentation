"use client";

import { ESIGN_TONE_TEXT_CLASS, esignWaitingOnMeta } from "@/entities/esign";
import type { EsignBoardDocumentRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { companyColumn, HoverPrefetchLink, OutlineStatusBadge, TruncatedText } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import {
  documentPackageHref,
  documentPackageLabel,
  documentUpdatedLine,
} from "../lib/document-row";

type Row = EsignBoardDocumentRead;

/** Loading bar widths, cycled by row so the skeleton isn't a block. */
const WIDTHS = ["w-[70%]", "w-[45%]", "w-[85%]", "w-[55%]"] as const;
const widthFor = (rowIndex: number): string => WIDTHS[rowIndex % WIDTHS.length] ?? WIDTHS[0];

/** A grey bar in a line box of the loaded text's height. */
const bar = (line: "h-5" | "h-4", className: string) => (
  <span aria-hidden className={cn("flex w-full items-center", line)}>
    <Skeleton
      className={cn(line === "h-5" ? "h-3.5" : "h-3", "max-w-full rounded-md", className)}
    />
  </span>
);

/** The Document cell's two lines (14px over 12px). */
const twoLineSkeleton = (rowIndex: number) => (
  <span className="flex w-full flex-col">
    {bar("h-5", widthFor(rowIndex))}
    {bar("h-4", widthFor(rowIndex + 1))}
  </span>
);

/**
 * Submitted › Documents columns (Figma 6431:114020): Document (the name —
 * a link to its package — over the package's title) · Driver · Carrier
 * (only under several companies) · Waiting on · Updated. Not sortable: the
 * list keeps the backend's open-items-first order, which a client re-sort of
 * the loaded pages would break. The frame's first title ("Status") was copied
 * from another frame; the cell is the document.
 */
export function getEsignDocumentColumns({
  showCompany = false,
}: { showCompany?: boolean } = {}): ColumnDef<Row>[] {
  return [
    {
      id: "document",
      header: "Document",
      accessorFn: (row) => row.name,
      size: 300,
      minSize: 220,
      enableSorting: false,
      meta: { grow: true, skeleton: twoLineSkeleton },
      cell: ({ row: { original: doc } }) => {
        const href = documentPackageHref(doc);
        const label = documentPackageLabel(doc);
        return (
          <div className="flex min-w-0 flex-col">
            {href ? (
              <HoverPrefetchLink
                href={href}
                className="truncate text-sm/5 font-medium text-label hover:underline"
              >
                {doc.name}
              </HoverPrefetchLink>
            ) : (
              <TruncatedText className="text-sm/5 font-medium text-label">{doc.name}</TruncatedText>
            )}
            {label ? (
              <TruncatedText className="text-xs/4 font-medium text-label-secondary">
                {label}
              </TruncatedText>
            ) : null}
          </div>
        );
      },
    },
    {
      id: "driver",
      header: "Driver",
      accessorFn: (row) => row.owner_label ?? "",
      size: 180,
      minSize: 140,
      enableSorting: false,
      meta: { skeleton: (rowIndex) => bar("h-5", widthFor(rowIndex + 1)) },
      cell: ({ row: { original: doc } }) =>
        doc.owner_label ? (
          <TruncatedText className="text-sm/5 font-medium text-label">
            {doc.owner_label}
          </TruncatedText>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
    ...(showCompany
      ? [
          companyColumn<Row>((row) => row.company, {
            header: "Carrier",
            size: 180,
            enableSorting: false,
          }),
        ]
      : []),
    {
      id: "waiting_on",
      header: "Waiting on",
      accessorFn: (row) => row.waiting_on ?? "",
      size: 170,
      minSize: 140,
      enableSorting: false,
      meta: { skeleton: () => <Skeleton aria-hidden className="h-6 w-28 rounded-[10px]" /> },
      cell: ({ row: { original: doc } }) => {
        const meta = esignWaitingOnMeta(doc.waiting_on);
        return (
          <OutlineStatusBadge
            label={meta.label}
            className={cn("rounded-[10px] px-2", ESIGN_TONE_TEXT_CLASS[meta.tone])}
          />
        );
      },
    },
    {
      id: "updated_at",
      header: "Updated",
      accessorFn: (row) => row.updated_at ?? "",
      size: 240,
      minSize: 200,
      enableSorting: false,
      meta: { grow: true, skeleton: (rowIndex) => bar("h-5", widthFor(rowIndex + 2)) },
      cell: ({ row: { original: doc } }) => (
        <TruncatedText className="text-sm/5 font-medium text-label">
          {documentUpdatedLine(doc)}
        </TruncatedText>
      ),
    },
  ];
}
