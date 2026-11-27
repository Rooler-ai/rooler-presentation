"use client";

import { useEffect, useMemo, useState } from "react";

import type { TrainingAssignmentRead } from "@/shared/api/generated/models";
import { safetyTrainingTrainingAssignmentsQueryConfig } from "@/shared/api/generated/safety-training/safety-training";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { formatDate, formatShortDateTime } from "@/shared/lib/format";
import { PERMISSIONS, useCan, usePermissions } from "@/shared/rbac";
import { EntityLink, showErrorToast, toolbarIconButtonClass } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconPlus } from "@/shared/ui/icons";
import { DataGridTable, type ColumnDef } from "@/shared/ui/data-grid-table";
import {
  withServerSortability,
  type SortFieldMap,
} from "@/shared/ui/data-grid-table/server-sorting";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import { useCoachingAssignmentParam } from "../hooks/use-coaching-assignment-param";
import { useTrainingAssignment, useTrainingAssignments } from "../hooks/use-training-assignments";
import { isCoachingAssignment, scoreLine } from "../model/training";
import { AssignLessonDialog } from "./assign-lesson-dialog";
import { CoachingAssignmentDialog, isCoachingOpen } from "./coaching-assignment-dialog";

const TABLE_ID = "safety-coaching-queue";

/** Column id → `sort=` field; only those the endpoint's query-config lists become sortable. */
const COACHING_SORT_FIELDS: SortFieldMap = {
  driver: "driver.user.first_name",
  coach: "owner.first_name",
  due: "due_on",
  status: "status",
  opened: "created_at",
};

function getCoachingColumns(
  driverHref: (uuid: string) => string,
): ColumnDef<TrainingAssignmentRead>[] {
  return [
    {
      id: "driver",
      accessorFn: (row) => row.driver?.full_name ?? "",
      header: "Driver",
      size: 180,
      cell: ({ row }) => {
        const driver = row.original.driver;
        return driver ? (
          <EntityLink href={driverHref(driver.uuid)} className="truncate">
            {driver.full_name ?? "Driver"}
          </EntityLink>
        ) : (
          <span className="text-label-tertiary">—</span>
        );
      },
    },
    {
      id: "coaching",
      accessorFn: (row) => row.title,
      header: "Coaching or lesson",
      size: 320,
      cell: ({ row }) => {
        const assignment = row.original;
        const count = assignment.events?.length ?? 0;
        const sources = assignment.sources ?? [];
        // A coaching counts its events; a lesson says why it was assigned.
        let detail: string | null = null;
        if (isCoachingAssignment(assignment)) {
          detail = count > 0 ? `${count} ${count === 1 ? "event" : "events"}` : null;
        } else if (sources.length > 1) {
          detail = `${sources.length} reasons`;
        } else {
          detail = sources[0]?.label ?? assignment.trigger_label ?? null;
        }
        return (
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-label">
              {assignment.lesson?.title ?? assignment.title}
            </span>
            {detail ? (
              <span className="truncate text-[12px] text-label-secondary">{detail}</span>
            ) : null}
          </div>
        );
      },
    },
    {
      id: "coach",
      accessorFn: (row) => row.owner?.full_name ?? "",
      header: "Coach",
      size: 170,
      cell: ({ row }) =>
        row.original.owner?.full_name ? (
          <span className="truncate">{row.original.owner.full_name}</span>
        ) : (
          <span className="text-label-tertiary">—</span>
        ),
    },
    {
      id: "due",
      accessorFn: (row) => row.due_on,
      header: "Due",
      size: 150,
      cell: ({ row }) => (
        <div className="flex items-center gap-2 tabular-nums">
          <span>{formatDate(row.original.due_on)}</span>
          {row.original.overdue && isCoachingOpen(row.original) ? (
            <span className="text-[12px] font-medium text-destructive">Overdue</span>
          ) : null}
        </div>
      ),
    },
    {
      id: "status",
      accessorFn: (row) => row.status,
      header: "Status",
      size: 130,
      cell: ({ row }) => <span>{row.original.status_label}</span>,
    },
    {
      id: "delivery",
      accessorFn: (row) => row.delivery_label ?? "",
      header: "How",
      size: 140,
      cell: ({ row }) => {
        const how = row.original.delivery_label;
        return how ? (
          <span className="truncate">{how}</span>
        ) : (
          <span className="text-label-tertiary">—</span>
        );
      },
    },
    {
      id: "scheduled",
      accessorFn: (row) => row.scheduled_at ?? "",
      header: "Booked for",
      size: 140,
      cell: ({ row }) =>
        row.original.scheduled_at ? (
          <span className="tabular-nums">{formatShortDateTime(row.original.scheduled_at)}</span>
        ) : (
          <span className="text-label-tertiary">—</span>
        ),
    },
    {
      id: "score",
      accessorFn: (row) => row.score ?? -1,
      header: "Score",
      size: 120,
      cell: ({ row }) => {
        const line = scoreLine(row.original);
        return line ? (
          <span className="tabular-nums">{line}</span>
        ) : (
          <span className="text-label-tertiary">—</span>
        );
      },
    },
    {
      id: "opened",
      accessorFn: (row) => row.created_at,
      header: "Opened",
      size: 130,
      cell: ({ row }) => (
        <span className="tabular-nums text-label-secondary">
          {formatDate(row.original.created_at)}
        </span>
      ),
    },
  ];
}

/**
 * The page header's "Assign a lesson" (`training:manage`): the dialog, then
 * the new assignment opens (`?assignment=`). Nothing without the permission.
 */
export function AssignLessonButton() {
  const canManage = useCan(PERMISSIONS.TRAINING_MANAGE);
  const { openAssignment } = useCoachingAssignmentParam();
  const [open, setOpen] = useState(false);
  if (!canManage) return null;
  return (
    <>
      <Button
        type="button"
        className="h-9 gap-1.5 rounded-xl px-3 shadow-none"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <IconPlus className="size-4" aria-hidden />
        Assign a lesson
      </Button>
      <ReportingBoundary name="safety-assign-lesson">
        <AssignLessonDialog open={open} onOpenChange={setOpen} onAssigned={openAssignment} />
      </ReportingBoundary>
    </>
  );
}

/**
 * Safety › Coaching & training — the company's coaching (one per driver,
 * closing on its events) and lessons (handoff 15: from the training rules or
 * assigned by hand), open and finished (`GET /safety/training-assignments`),
 * with the endpoint's query-config filters (`overdue`, `lesson.uuid`,
 * `delivery`, …) and server sort. A row opens it (`?assignment=<uuid>`, which
 * a compliance item's "Open the coaching" and a training task card link to;
 * one not on the loaded page is read on its own); its buttons are the row's
 * `actions[]`.
 */
export function CoachingQueue() {
  const { driverPageHref } = useEntityDetailUrlOpeners();
  const canManage = useCan(PERMISSIONS.TRAINING_MANAGE);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(COACHING_SORT_FIELDS);
  const {
    assignmentUuid: selectedUuid,
    openAssignment,
    closeAssignment,
  } = useCoachingAssignmentParam();

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "safety-training-assignments",
    safetyTrainingTrainingAssignmentsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const queue = useTrainingAssignments({
    ...(filters ? { filters } : {}),
    ...(sortParam ? { sort: sortParam } : {}),
  });

  const columns = useMemo(
    () =>
      withServerSortability(
        getCoachingColumns(driverPageHref),
        COACHING_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [driverPageHref, queryConfig?.sortable],
  );

  const listed = useMemo(
    () => queue.rows.find((row) => row.uuid === selectedUuid) ?? null,
    [queue.rows, selectedUuid],
  );
  // A deep link whose row isn't on the loaded page: `GET /safety/training-assignments/{uuid}`.
  const single = useTrainingAssignment(selectedUuid && !listed ? selectedUuid : null);
  const selected = listed ?? (single.data?.uuid === selectedUuid ? single.data : null);

  // A link to a coaching this person can't open (deleted, another company's,
  // neither `safety_event:read` nor `training:manage`): say so once and drop the param.
  const canReadCoaching = useCan(PERMISSIONS.SAFETY_EVENT_READ) || canManage;
  const permissionsResolved = usePermissions() !== undefined;
  const unavailable =
    Boolean(selectedUuid) && (single.isError || (permissionsResolved && !canReadCoaching));
  useEffect(() => {
    if (!unavailable) return;
    showErrorToast("That coaching or lesson isn't available.");
    closeAssignment();
  }, [unavailable, closeAssignment]);

  return (
    // Inside the page's white panel: the line of copy, then the grid (its toolbar's own 12px inset).
    <div className="flex flex-col gap-1">
      <p className="text-sm text-label-secondary">
        Marking an event needs coaching opens a coaching for the driver; every event that needs
        coaching joins it, and it closes itself once none still needs coaching. Lessons come from
        the training rules or are assigned by hand, and close when the driver passes.
      </p>

      <QueryFilterError
        isError={queue.isError}
        error={queue.error}
        fallback="Couldn't load the coaching and lessons"
        onRetry={() => void queue.refetch()}
        isRetrying={queue.isFetching}
      />

      <DataGridTable
        tableId={TABLE_ID}
        autoHeight
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={queue.rows}
        getRowId={(row) => row.uuid}
        serverSorting={{ sorting, onSortingChange }}
        isLoading={queue.isLoading}
        fetchNextPage={() => void queue.fetchNextPage()}
        hasNextPage={Boolean(queue.hasNext)}
        isFetchingNextPage={queue.isFetchingNextPage}
        onRowClick={(row) => openAssignment(row.uuid)}
        emptyState={
          <p className="py-4 text-sm text-label-secondary">
            {rules.length > 0 ? "Nothing matches." : "No coaching or lessons yet."}
          </p>
        }
        renderToolbarLeft={() => (
          <div className="flex flex-wrap items-center gap-2">
            <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
            {queue.data && queue.total !== undefined ? (
              <span className="text-[13px] text-label-secondary">
                {queue.total} {queue.total === 1 ? "item" : "items"}
              </span>
            ) : null}
          </div>
        )}
        renderToolbarEnd={
          <QueryFilterButton
            config={queryConfig}
            isLoading={isConfigLoading}
            activeCount={activeFieldCount(rules)}
            open={filtersOpen}
            onOpenChange={setFiltersOpen}
            className={toolbarIconButtonClass}
          />
        }
        renderBeforeBody={
          <QueryFilterPanel
            config={queryConfig}
            rules={rules}
            onChange={setRules}
            open={filtersOpen}
            onClose={() => setFiltersOpen(false)}
          />
        }
      />

      <CoachingAssignmentDialog
        assignment={selected}
        onOpenChange={(open) => {
          if (!open) closeAssignment();
        }}
      />
    </div>
  );
}
