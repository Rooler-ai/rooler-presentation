"use client";

import type { ColumnDef } from "@/shared/ui/data-grid-table";
import type { SortFieldMap } from "@/shared/ui/data-grid-table/server-sorting";

import type { CandidateRow } from "../model/candidate-row";
import { CandidateRowMenu, type CandidateRowMenuActions } from "./candidate-row-menu";
import { StageSelectCell } from "./stage-select-cell";
import { CandidateCell, CandidateCellSkeleton } from "./table-cells/candidate-cell";
import { CdlCell } from "./table-cells/cdl-cell";
import { ContactCell } from "./table-cells/contact-cell";
import { InStageCell } from "./table-cells/in-stage-cell";
import { NextStepCell } from "./table-cells/next-step-cell";
import { RecruiterSourceCell } from "./table-cells/recruiter-source-cell";

export interface CandidateColumnActions extends CandidateRowMenuActions {
  onOpen: (id: string) => void;
  /** `candidate:update` — the inline stage / recruiter pickers are read-only without it. */
  canUpdate: boolean;
}

/**
 * column.id → backend sort field (intersected with query-config.sortable, so a
 * field the backend doesn't sort on leaves its column unsortable).
 *
 * - `fullName` sorts on `first_name`: the list can't sort on `full_name`, and the
 *   name reads first name first.
 * - `recruiterName` stays unsortable until the backend sorts on a recruiter name
 *   (asked as a nice-to-have in BAC-524 §7).
 */
export const CANDIDATE_SORT_FIELDS: SortFieldMap = {
  fullName: "first_name",
  stage: "stage",
  recruiterName: "assigned_recruiter.full_name",
  stageEnteredAt: "stage_entered_at",
};

/**
 * The candidates table (Figma 6951:86693): Candidate · Stage · Contact ·
 * Next step · CDL · Recruiter & Source · In stage. Next step, CDL and the In
 * stage limit come from the hiring case and the stage (BAC-524); a row without
 * them shows a muted dash.
 */
export function getCandidateColumns(actions: CandidateColumnActions): ColumnDef<CandidateRow>[] {
  return [
    {
      id: "fullName",
      header: "Candidate",
      accessorKey: "fullName",
      cell: ({ row }) => <CandidateCell row={row.original} onOpen={actions.onOpen} />,
      size: 286,
      minSize: 220,
      enableHiding: false,
      meta: {
        grow: true,
        skeleton: (rowIndex) => <CandidateCellSkeleton rowIndex={rowIndex} />,
      },
    },
    {
      id: "stage",
      header: "Stage",
      accessorFn: (r) => r.stageLabel,
      cell: ({ row }) => <StageSelectCell row={row.original} disabled={!actions.canUpdate} />,
      size: 200,
      minSize: 140,
    },
    {
      id: "contact",
      header: "Contact",
      cell: ({ row }) => <ContactCell row={row.original} />,
      size: 200,
      minSize: 160,
      enableSorting: false,
    },
    {
      id: "nextStep",
      header: "Next step",
      cell: ({ row }) => <NextStepCell row={row.original} />,
      size: 340,
      minSize: 200,
      enableSorting: false,
    },
    {
      id: "cdl",
      header: "CDL",
      accessorFn: (r) => r.cdlSummary,
      cell: ({ row }) => <CdlCell row={row.original} />,
      size: 180,
      minSize: 140,
      enableSorting: false,
    },
    {
      id: "recruiterName",
      header: "Recruiter & Source",
      accessorFn: (r) => r.recruiterName,
      cell: ({ row }) => <RecruiterSourceCell row={row.original} canUpdate={actions.canUpdate} />,
      size: 180,
      minSize: 150,
    },
    {
      id: "stageEnteredAt",
      header: "In stage",
      accessorKey: "stageEnteredAt",
      cell: ({ row }) => <InStageCell row={row.original} />,
      size: 204,
      minSize: 140,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <CandidateRowMenu
            row={row.original}
            onArchive={actions.onArchive}
            onAiCall={actions.onAiCall}
            triggerClassName="size-7 rounded-lg text-label-secondary"
          />
        </div>
      ),
      enableSorting: false,
      size: 48,
      minSize: 48,
    },
  ];
}
