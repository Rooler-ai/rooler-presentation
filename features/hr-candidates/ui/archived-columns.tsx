"use client";

import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { formatDate } from "@/shared/lib/format";
import { companyColumn, TruncatedText } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import type { SortFieldMap } from "@/shared/ui/data-grid-table/server-sorting";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconDotsHorizontal } from "@/shared/ui/icons";

import { canReengageCase, canRestoreCase } from "../lib/reengage";
import { CLEARINGHOUSE_QUERY_NOTE, SNOOZE_MONTHS } from "../lib/resurface";
import type { CandidateRow } from "../model/candidate-row";
import { archivedTargetOf } from "./eligible-again-group";
import { CandidateCell, CandidateCellSkeleton } from "./table-cells/candidate-cell";
import type { ArchivedCaseActions } from "./use-archived-case-actions";

/** column.id → backend sort field (intersected with the list's query-config). */
export const ARCHIVED_SORT_FIELDS: SortFieldMap = {
  fullName: "first_name",
  archivedAt: "archived_at",
  archivedReasonLabel: "archived_reason",
};

/**
 * The sort fields this viewer may use. The reason sorts on the raw
 * `archived_reason`, so without `drug_test:read` a masked row ("Did not pass a
 * required check") would sort where Clearinghouse or drug test does and give
 * the reason away — such a viewer can't sort by it.
 */
export const ARCHIVED_SORT_FIELDS_MASKED: SortFieldMap = {
  fullName: "first_name",
  archivedAt: "archived_at",
};

/** "Eligible again on Mar 3, 2027", "Eligible again now", or "Won't come back". */
function eligibleAgainText(row: CandidateRow): string {
  if (row.raw.resurfaced_at) return "Eligible again now";
  if (!row.raw.eligible_again_on) return "Won't come back";
  return formatDate(row.raw.eligible_again_on);
}

/**
 * A row's ⋯ menu: Re-engage (a new case in Lead), Restore (back to its
 * stage), Snooze (3 / 6 / 12 months) and Don't resurface — each only when the
 * viewer may and the case allows it (the row's own `can_reengage` /
 * `can_restore`). A case already re-engaged offers "Open the new case" instead.
 */
function ArchivedRowMenu({ row, actions }: { row: CandidateRow; actions: ArchivedCaseActions }) {
  const { onOpenCandidate } = useEntityDetailUrlOpeners();
  const target = archivedTargetOf(row);
  const newCase = row.raw.reengaged_case_uuid ?? null;
  const reengage = actions.canReengage && canReengageCase(row.raw);
  const restore = actions.canRestore && canRestoreCase(row.raw);
  // Duplicate and Do not rehire never resurface; a past "Don't resurface" has no date.
  const resurfaces = actions.canResurface && canReengageCase(row.raw);
  if (!reengage && !restore && !resurfaces && !newCase) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 rounded-lg text-label-secondary"
          aria-label={`Actions for ${row.fullName}`}
        >
          <IconDotsHorizontal className="size-4" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {newCase ? (
          <DropdownMenuItem onSelect={() => onOpenCandidate(newCase)}>
            Open the new case
          </DropdownMenuItem>
        ) : null}
        {reengage ? (
          <DropdownMenuItem onSelect={() => actions.reengage(target)}>Re-engage</DropdownMenuItem>
        ) : null}
        {restore ? (
          <DropdownMenuItem onSelect={() => actions.restore(target)}>Restore</DropdownMenuItem>
        ) : null}
        {resurfaces ? (
          <>
            {newCase || reengage || restore ? <DropdownMenuSeparator /> : null}
            <DropdownMenuSub>
              <DropdownMenuSubTrigger disabled={actions.isSnoozing}>Snooze</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {SNOOZE_MONTHS.map((months) => (
                  <DropdownMenuItem key={months} onSelect={() => actions.snooze(target, months)}>
                    {months} months
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            {row.raw.eligible_again_on || row.raw.resurfaced_at ? (
              <DropdownMenuItem onSelect={() => actions.stopResurface(target)}>
                Don&apos;t resurface
              </DropdownMenuItem>
            ) : null}
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The Archived tab's table: Candidate · Company (under several companies) ·
 * Reason · Archived · Eligible again · actions. The reason and its
 * explanation come masked from the server for a Clearinghouse / drug-test
 * archive read without `drug_test:read`.
 */
export function getArchivedColumns({
  onOpen,
  actions,
  showCompany,
}: {
  onOpen: (id: string) => void;
  actions: ArchivedCaseActions;
  /** `useShowCompanyColumn()` — the case's company, when several are selected. */
  showCompany: boolean;
}): ColumnDef<CandidateRow>[] {
  return [
    {
      id: "fullName",
      header: "Candidate",
      accessorKey: "fullName",
      cell: ({ row }) => <CandidateCell row={row.original} onOpen={onOpen} />,
      size: 286,
      minSize: 220,
      enableHiding: false,
      meta: {
        grow: true,
        skeleton: (rowIndex) => <CandidateCellSkeleton rowIndex={rowIndex} />,
      },
    },
    ...(showCompany ? [companyColumn<CandidateRow>((row) => row.raw.case_company)] : []),
    {
      id: "archivedReasonLabel",
      header: "Reason",
      accessorKey: "archivedReasonLabel",
      cell: ({ row }) => (
        <span className="flex min-w-0 flex-col">
          <TruncatedText className="text-sm/5 font-medium text-label">
            {row.original.archivedReasonLabel ?? "—"}
          </TruncatedText>
          <TruncatedText className="text-xs/4 text-label-secondary">
            {row.original.stageLabel}
          </TruncatedText>
        </span>
      ),
      size: 220,
      minSize: 160,
    },
    {
      id: "archivedAt",
      header: "Archived",
      accessorKey: "archivedAt",
      cell: ({ row }) => (
        <span className="text-sm/5 text-label">{formatDate(row.original.archivedAt)}</span>
      ),
      size: 140,
      minSize: 120,
    },
    {
      id: "eligibleAgain",
      header: "Eligible again",
      cell: ({ row }) => (
        <span className="flex min-w-0 flex-col">
          <TruncatedText className="text-sm/5 text-label">
            {eligibleAgainText(row.original)}
          </TruncatedText>
          {row.original.raw.eligible_again_because ? (
            <TruncatedText className="text-xs/4 text-label-secondary">
              {row.original.raw.eligible_again_because}
            </TruncatedText>
          ) : null}
          {row.original.raw.needs_clearinghouse_query ? (
            <TruncatedText className="text-xs/4 text-accent-orange">
              {CLEARINGHOUSE_QUERY_NOTE}
            </TruncatedText>
          ) : null}
        </span>
      ),
      size: 300,
      minSize: 200,
      enableSorting: false,
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => <ArchivedRowMenu row={row.original} actions={actions} />,
      size: 56,
      minSize: 56,
      enableSorting: false,
      enableHiding: false,
    },
  ];
}
