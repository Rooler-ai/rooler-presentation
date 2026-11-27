"use client";

import { createContext, useContext } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { ESIGN_TONE_CLASS, ESIGN_TONE_TEXT_CLASS, esignPackageStatusMeta } from "@/entities/esign";
import type { EsignBoardPackageRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { companyColumn, OutlineStatusBadge, TruncatedText } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconChevronRight } from "@/shared/ui/icons";

import { driverSubline, eventLine, signedText, waitLine } from "../lib/package-row";

type Row = EsignBoardPackageRead;

/**
 * The open rows and their toggle, read by the chevron cell — through context,
 * so opening a row doesn't rebuild the columns.
 */
export const PackageRowsContext = createContext<{
  isOpen: (uuid: string) => boolean;
  toggle: (uuid: string) => void;
}>({ isOpen: () => false, toggle: () => {} });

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

/** Two lines of text (14px over 12px), as the frame's Driver and Last activity cells. */
const twoLineSkeleton = (rowIndex: number) => (
  <span className="flex w-full flex-col">
    {bar("h-5", widthFor(rowIndex))}
    {bar("h-4", widthFor(rowIndex + 1))}
  </span>
);

const progressFill = (status: string) =>
  status === "completed"
    ? "bg-accent-green"
    : status === "declined" || status === "voided"
      ? "bg-label-tertiary"
      : "bg-primary";

function ToggleCell({ row }: { row: Row }) {
  const { isOpen, toggle } = useContext(PackageRowsContext);
  const open = isOpen(row.uuid);
  const name = row.owner_label || row.title || "this package";
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={`${open ? "Hide" : "Show"} the documents of ${name}`}
      onClick={() => toggle(row.uuid)}
      className="flex size-9 cursor-pointer items-center justify-center rounded-[10px] border border-line bg-surface text-label hover:bg-surface-secondary"
    >
      <IconChevronRight
        aria-hidden
        className={cn("size-4 transition-transform", open && "rotate-90")}
      />
    </button>
  );
}

/**
 * Submitted › Packages columns (Figma 6431:113587): Driver · Carrier (only
 * under several companies) · Signed · Status · Last activity, then the
 * row's open/close button. The server orders the list; nothing sorts here.
 */
export function getPackageColumns({ showCompany }: { showCompany: boolean }): ColumnDef<Row>[] {
  return [
    {
      id: "driver",
      header: "Driver",
      accessorFn: (row) => row.owner_label ?? row.title ?? "",
      size: 260,
      minSize: 200,
      enableSorting: false,
      meta: { grow: true, skeleton: twoLineSkeleton },
      cell: ({ row: { original: row } }) => (
        <div className="flex min-w-0 flex-col">
          <div className="flex min-w-0 items-center gap-2">
            <TruncatedText className="text-sm/5 font-medium text-label">
              {row.owner_label || row.title || "Unnamed driver"}
            </TruncatedText>
            {row.old_email_flag ? (
              <span
                className={cn(
                  "inline-flex h-5 shrink-0 items-center rounded-md px-1.5 text-[11px] font-semibold",
                  ESIGN_TONE_CLASS.amber,
                )}
              >
                Old email
              </span>
            ) : null}
          </div>
          <TruncatedText className="text-xs/4 font-medium text-label-secondary">
            {driverSubline(row)}
          </TruncatedText>
        </div>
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
      id: "signed",
      header: "Signed",
      accessorFn: (row) => row.signatures.signed,
      size: 180,
      minSize: 150,
      enableSorting: false,
      meta: { skeleton: twoLineSkeleton },
      cell: ({ row: { original: row } }) => {
        const { signed, total } = row.signatures;
        const percent = total > 0 ? Math.round((signed / total) * 100) : 0;
        return (
          <div className="flex w-full flex-col gap-1">
            <span className="text-sm/5 font-medium text-label">{signedText(row.signatures)}</span>
            <span
              aria-hidden
              className="block h-1.5 w-full overflow-hidden rounded-xl bg-surface-tertiary"
            >
              <span
                className={cn("block h-1.5", progressFill(row.status))}
                style={{ width: `${percent}%` }}
              />
            </span>
          </div>
        );
      },
    },
    {
      id: "status",
      header: "Status",
      accessorFn: (row) => row.status,
      size: 160,
      minSize: 130,
      enableSorting: false,
      meta: { skeleton: () => <Skeleton aria-hidden className="h-6 w-28 rounded-[10px]" /> },
      cell: ({ row: { original: row } }) => {
        const status = esignPackageStatusMeta(row.status);
        return (
          <OutlineStatusBadge
            label={status.label}
            className={cn("rounded-[10px] px-2", ESIGN_TONE_TEXT_CLASS[status.tone])}
          />
        );
      },
    },
    {
      id: "activity",
      header: "Last activity",
      accessorFn: (row) => row.last_event?.at ?? "",
      size: 280,
      minSize: 200,
      enableSorting: false,
      meta: { grow: true, skeleton: twoLineSkeleton },
      cell: ({ row: { original: row } }) => {
        // The clock of the wait line: a render's own "now" is close enough for days.
        const wait = waitLine(row, new Date());
        return (
          <div className="flex min-w-0 flex-col">
            <TruncatedText className="text-sm/5 font-medium text-label">
              {row.last_event ? eventLine(row.last_event) : "—"}
            </TruncatedText>
            {wait ? (
              <span
                className={cn(
                  "text-xs/4 font-medium",
                  wait.tone === "overdue" ? "text-accent-red" : "text-label-secondary",
                )}
              >
                {wait.text}
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      id: "toggle",
      header: () => <span className="sr-only">Documents</span>,
      size: 60,
      minSize: 60,
      enableSorting: false,
      enableResizing: false,
      enableHiding: false,
      meta: {
        disableColumnReorder: true,
        skeleton: () => <Skeleton aria-hidden className="size-9 rounded-[10px]" />,
      },
      cell: ({ row: { original: row } }) => <ToggleCell row={row} />,
    },
  ];
}
