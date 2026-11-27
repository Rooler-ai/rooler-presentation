"use client";

import { useMemo, useState } from "react";
import { Calendar } from "lucide-react";

import { useScopedRouter } from "@/shared/ui";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { cn } from "@/shared/lib/cn";
import {
  IconArrowNarrowLeft,
  IconArrowNarrowRight,
  IconFile06,
  IconPlus,
  IconUsers01,
} from "@/shared/ui/icons";

import { useInfinitePtiOccurrencesQuery } from "../hooks/use-pti-occurrences";
import { usePtiScheduleDetailQuery } from "../hooks/use-pti-schedules";
import { WEEKDAYS } from "../model/labels";
import type { PTIScheduleRead } from "../model/types";
import { AddScheduleDriverDialog } from "./add-schedule-driver-dialog";
import { getPtiOccurrencesColumns } from "./pti-occurrences-columns";
import { ChipGroup, ChipIconCell, chipCellClassName } from "./schedule-chips";

const DAY_MS = 86_400_000;

/** Inclusive length of a start→end window, in days. `null` when open-ended. */
function daySpan(start?: string | null, end?: string | null): number | null {
  if (!start || !end) return null;
  const from = Date.parse(`${start}T00:00:00Z`);
  const to = Date.parse(`${end}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to)) return null;
  const days = Math.round((to - from) / DAY_MS) + 1;
  return days > 0 ? days : null;
}

/** "Daily" when no weekday is singled out, else the chosen days in week order. */
function cadenceLabel(schedule: PTIScheduleRead): string {
  const days = (schedule.days_of_week ?? []).slice().sort((a, b) => a - b);
  if (days.length === 0) return "Daily";
  return days
    .map((day) => WEEKDAYS.find((weekday) => weekday.value === day)?.short ?? day)
    .join(", ");
}

export interface PtiScheduleDetailViewProps {
  scheduleUuid: string;
  /** Where the back arrow navigates without {@link onBack} — the Recurring tab. */
  basePath?: string;
  /** Override back navigation entirely. */
  onBack?: () => void;
  /** Where an occurrence row links — the One time tab's record route. */
  occurrenceBasePath?: string;
}

/**
 * A recurring schedule's page (Figma 2362:40826): the back-arrow bar carrying the
 * schedule name over a strip of chips — template, the start→end window with its
 * cadence and day span, the driver count, the active pill — and below them the
 * occurrences this schedule generated (`?schedule_uuid=`).
 */
export function PtiScheduleDetailView({
  scheduleUuid,
  basePath,
  onBack,
  occurrenceBasePath,
}: PtiScheduleDetailViewProps) {
  const router = useScopedRouter();
  const canUpdate = useCan(PERMISSIONS.PTI_UPDATE);
  const root = basePath ?? "/fleet/pti/schedules";
  const occurrenceRoot = occurrenceBasePath ?? "/fleet/pti/inspections";

  const [addDriverOpen, setAddDriverOpen] = useState(false);

  const { data: schedule, isLoading } = usePtiScheduleDetailQuery(scheduleUuid);
  const {
    rows,
    isLoading: isOccurrencesLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfinitePtiOccurrencesQuery({ schedule_uuid: scheduleUuid });

  const columns = useMemo(
    () =>
      getPtiOccurrencesColumns(occurrenceRoot, {
        showReference: true,
        showTemplate: true,
        hideDate: true,
      }),
    [occurrenceRoot],
  );

  const span = daySpan(schedule?.start_date, schedule?.end_date);
  const driverCount = schedule?.drivers?.length ?? 0;
  const handleBack = onBack ?? (() => router.push(root));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Header + chip strip share one bottom rule (Figma 2362:40850). */}
      <div className="shrink-0 border-b border-line bg-surface">
        <header className="flex h-[54px] items-center px-4 py-3">
          <button
            type="button"
            onClick={handleBack}
            className="flex min-w-0 cursor-pointer items-center gap-2 text-label"
          >
            <IconArrowNarrowLeft className="size-6 shrink-0" aria-hidden="true" />
            <span className="truncate text-xl/8 font-medium">
              {schedule?.name ?? "PTI schedule"}
            </span>
          </button>
        </header>

        <div className="flex flex-wrap items-center gap-2 p-3">
          {isLoading || !schedule ? (
            <>
              <Skeleton className="h-8 w-[220px] rounded-xl" />
              <Skeleton className="h-8 w-[320px] rounded-xl" />
              <Skeleton className="h-8 w-[120px] rounded-xl" />
            </>
          ) : (
            <>
              <ChipGroup>
                <ChipIconCell tinted>
                  <IconFile06 className="size-4" aria-hidden />
                </ChipIconCell>
                <span className={chipCellClassName}>{schedule.template_name ?? "No template"}</span>
              </ChipGroup>

              <ChipGroup>
                <ChipIconCell tinted>
                  <Calendar className="size-4" strokeWidth={1.5} aria-hidden />
                </ChipIconCell>
                <span className={chipCellClassName}>
                  <span className="tabular-nums">{schedule.start_date ?? "—"}</span>
                  <IconArrowNarrowRight className="size-4 text-label-secondary" aria-hidden />
                  <span className="tabular-nums">{schedule.end_date ?? "Open-ended"}</span>
                </span>
                <span className={chipCellClassName}>{cadenceLabel(schedule)}</span>
                {span === null ? null : (
                  <span className={chipCellClassName}>
                    {span} {span === 1 ? "day" : "days"}
                  </span>
                )}
              </ChipGroup>

              <ChipGroup>
                <ChipIconCell tinted>
                  <IconUsers01 className="size-4" aria-hidden />
                </ChipIconCell>
                <span className={chipCellClassName}>
                  {schedule.target_all_drivers
                    ? "All drivers"
                    : `${driverCount} ${driverCount === 1 ? "driver" : "drivers"}`}
                </span>
              </ChipGroup>

              <span
                className={cn(
                  "inline-flex h-8 shrink-0 items-center rounded-xl border border-line bg-surface px-3 text-sm/[18px] font-medium whitespace-nowrap",
                  schedule.is_active ? "text-accent-blue" : "text-label-secondary",
                )}
              >
                {schedule.is_active ? "Active" : "Inactive"}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
        <DataGridTable
          tableId="pti-schedule-occurrences"
          autoHeight
          columns={columns}
          data={rows}
          getRowId={(row) => row.uuid}
          isLoading={isOccurrencesLoading}
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          emptyState="This schedule has not generated an inspection yet."
          // Section look (Figma 2362:40888): ruled columns inside the grid frame.
          toolbarVariant="bar"
          compactLayout
          flushToolbar
          renderToolbarAfterSettings={
            canUpdate ? (
              <Button
                className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
                disabled={!schedule || schedule.target_all_drivers}
                title={
                  schedule?.target_all_drivers
                    ? "This schedule already targets every driver"
                    : undefined
                }
                onClick={() => setAddDriverOpen(true)}
              >
                <IconPlus className="mr-1.5 size-4" />
                Add driver
              </Button>
            ) : undefined
          }
        />
      </div>

      <AddScheduleDriverDialog
        open={addDriverOpen}
        onOpenChange={setAddDriverOpen}
        schedule={schedule ?? null}
      />
    </div>
  );
}

export default PtiScheduleDetailView;
