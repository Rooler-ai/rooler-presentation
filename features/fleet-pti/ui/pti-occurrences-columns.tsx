import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { cn } from "@/shared/lib/cn";
import { companyColumn, ProgressCell, HoverPrefetchLink } from "@/shared/ui";
import { IconAlertTriangle } from "@/shared/ui/icons";

import type { PTIOccurrenceListRead } from "../model/types";
import { OccurrenceStatusBadge } from "./occurrence-status-badge";

export type PtiOccurrencesColumnsOptions = {
  /**
   * Lead with the Reference column — the occurrence's human-readable id, which
   * is what names a one-time PTI (it has no recurrence to name it by). Off on
   * the embedded hosts, whose panels draw their own narrower column set.
   */
  showReference?: boolean;
  /**
   * Drop the Driver column — the Fleet list names a PTI by its reference, and a
   * driver-scoped list would only repeat the host page's subject.
   */
  hideDriver?: boolean;
  /** Drop the Truck column — for a truck-scoped host, which would only repeat its own subject. */
  hideTruck?: boolean;
  /** Drop the Trailer column — for a trailer-scoped host, which would only repeat its own subject. */
  hideTrailer?: boolean;
  /**
   * Add the Templates column — the Fleet > PTI list draws it (Figma
   * 2264:182269), off on hosts whose design never asked for it.
   */
  showTemplate?: boolean;
  /**
   * Drop the Date column — for a schedule-scoped list, whose header already
   * carries the start→end window the occurrences fall in (Figma 2362:40888).
   */
  hideDate?: boolean;
  /**
   * Open the occurrence in place instead of navigating to `basePath` — for
   * hosts that swap their own body for the review view (the truck PTI tab).
   */
  onOpen?: (row: PTIOccurrenceListRead) => void;
  /**
   * Add the Company column after the identity columns — the selection spans
   * several companies (`useShowCompanyColumn()`). Off on scoped hosts, whose
   * subject (a driver, a unit, a schedule) belongs to one company.
   */
  showCompany?: boolean;
};

const linkClassName = "truncate text-sm font-medium text-label hover:text-primary hover:underline";

/** Figma paints every cell in the 14px medium label ink, dashes included. */
const cellClassName = "text-sm font-medium text-label";

export function getPtiOccurrencesColumns(
  basePath: string,
  {
    showReference = false,
    hideDriver = false,
    hideTruck = false,
    hideTrailer = false,
    showTemplate = false,
    hideDate = false,
    onOpen,
    showCompany = false,
  }: PtiOccurrencesColumnsOptions = {},
): ColumnDef<PTIOccurrenceListRead>[] {
  const openCell = (row: PTIOccurrenceListRead, label: string, extraClassName?: string) =>
    onOpen ? (
      <button
        type="button"
        onClick={() => onOpen(row)}
        className={`${linkClassName} cursor-pointer ${extraClassName ?? ""}`}
      >
        {label}
      </button>
    ) : (
      <HoverPrefetchLink
        href={`${basePath}/${row.uuid}`}
        className={`${linkClassName} ${extraClassName ?? ""}`}
      >
        {label}
      </HoverPrefetchLink>
    );

  // Column set and widths follow Figma 2264:181242.
  return [
    ...(showReference
      ? [
          {
            id: "reference_number",
            header: "Reference",
            accessorKey: "reference_number",
            // The row's own identity, so it carries the link into the record.
            cell: ({ row }: { row: { original: PTIOccurrenceListRead } }) => {
              const reference = row.original.reference_number?.trim();
              return reference ? (
                openCell(row.original, reference, "tabular-nums")
              ) : (
                <span className={cellClassName}>—</span>
              );
            },
            size: 160,
            minSize: 120,
            enableHiding: false,
          } satisfies ColumnDef<PTIOccurrenceListRead>,
        ]
      : []),
    ...(hideDriver
      ? []
      : [
          {
            id: "driver",
            header: "Driver",
            accessorFn: (row: PTIOccurrenceListRead) => row.driver?.full_name ?? "",
            cell: ({ row }: { row: { original: PTIOccurrenceListRead } }) =>
              openCell(row.original, row.original.driver?.full_name ?? "—"),
            size: 240,
            minSize: 160,
            enableHiding: false,
          } satisfies ColumnDef<PTIOccurrenceListRead>,
        ]),
    ...(showCompany ? [companyColumn<PTIOccurrenceListRead>((row) => row.company)] : []),
    ...(hideTruck
      ? []
      : [
          {
            id: "truck",
            header: "Truck",
            // `vehicles` collects distinct trucks/trailers off the occurrence's own
            // step results — not the same list on every row, and normally at most
            // one of each, but never assumed singular.
            accessorFn: (row: PTIOccurrenceListRead) =>
              row.vehicles
                ?.filter((v) => v.type === "truck")
                .map((v) => v.number)
                .join(", ") ?? "",
            cell: ({ row }: { row: { original: PTIOccurrenceListRead } }) => {
              const numbers = row.original.vehicles
                ?.filter((v) => v.type === "truck")
                .map((v) => v.number);
              return (
                <span className={cellClassName}>{numbers?.length ? numbers.join(", ") : "—"}</span>
              );
            },
            size: 140,
            minSize: 100,
          } satisfies ColumnDef<PTIOccurrenceListRead>,
        ]),
    ...(hideTrailer
      ? []
      : [
          {
            id: "trailer",
            header: "Trailer",
            accessorFn: (row: PTIOccurrenceListRead) =>
              row.vehicles
                ?.filter((v) => v.type === "trailer")
                .map((v) => v.number)
                .join(", ") ?? "",
            cell: ({ row }: { row: { original: PTIOccurrenceListRead } }) => {
              const numbers = row.original.vehicles
                ?.filter((v) => v.type === "trailer")
                .map((v) => v.number);
              return (
                <span className={cellClassName}>{numbers?.length ? numbers.join(", ") : "—"}</span>
              );
            },
            size: 140,
            minSize: 100,
          } satisfies ColumnDef<PTIOccurrenceListRead>,
        ]),
    ...(showTemplate
      ? [
          {
            id: "template",
            header: "Templates",
            accessorKey: "template_name",
            cell: ({ row }: { row: { original: PTIOccurrenceListRead } }) => (
              <span className={cn(cellClassName, "truncate")}>
                {row.original.template_name?.trim() || "—"}
              </span>
            ),
            size: 240,
            minSize: 160,
            enableSorting: false,
          } satisfies ColumnDef<PTIOccurrenceListRead>,
        ]
      : []),
    ...(hideDate
      ? []
      : [
          {
            id: "due_date",
            header: "Date",
            accessorKey: "due_date",
            // Figma appends a time (`2026-08-21 (22:00)`); `due_date` is a plain
            // date, and the reminder time lives on the schedule, not here.
            cell: ({ row }: { row: { original: PTIOccurrenceListRead } }) =>
              // Last resort for the way in: taken only when neither Reference nor
              // Driver is drawn to carry it.
              hideDriver && !showReference ? (
                openCell(row.original, row.original.due_date, "tabular-nums")
              ) : (
                <span className={`${cellClassName} tabular-nums`}>{row.original.due_date}</span>
              ),
            size: 180,
            minSize: 120,
            enableHiding: false,
          } satisfies ColumnDef<PTIOccurrenceListRead>,
        ]),
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <OccurrenceStatusBadge status={row.original.status} />
          {row.original.ai_flagged ? (
            <span title="Flagged by the AI review" className="shrink-0">
              <IconAlertTriangle className="size-4 text-accent-orange" aria-hidden="true" />
            </span>
          ) : null}
        </div>
      ),
      size: 180,
      minSize: 120,
      enableSorting: false,
    },
    {
      id: "progress",
      header: "Step",
      cell: ({ row }) => (
        <ProgressCell
          size="md"
          tone="primary"
          done={row.original.completed_steps ?? 0}
          total={row.original.total_steps ?? 0}
        />
      ),
      size: 240,
      minSize: 160,
      enableSorting: false,
    },
    {
      id: "last_activity_at",
      header: "Last activity",
      cell: ({ row }) => {
        const ts = row.original.last_activity_at;
        return <span className={cellClassName}>{ts ? ts.slice(0, 10) : "—"}</span>;
      },
      size: 180,
      minSize: 120,
      meta: { grow: true },
    },
  ];
}
