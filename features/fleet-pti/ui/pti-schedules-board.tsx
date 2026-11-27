"use client";

import { useMemo, useState } from "react";
import { Calendar } from "lucide-react";

import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import { cn } from "@/shared/lib/cn";
import { getErrorMessage } from "@/shared/lib/errors";
import {
  CompanyBadge,
  ConfirmDialog,
  SearchField,
  showErrorToast,
  showSuccessToast,
  useScopedRouter,
  useShowCompanyColumn,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/components/empty";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  IconArrowNarrowRight,
  IconEdit02,
  IconPlus,
  IconTrash01,
  IconUsers01,
} from "@/shared/ui/icons";

import { useDeletePtiScheduleMutation, usePtiSchedulesQuery } from "../hooks/use-pti-schedules";
import { WEEKDAYS } from "../model/labels";
import type { PTIScheduleRead } from "../model/types";
import { PtiScheduleDialog } from "./pti-schedule-dialog";
import { ChipGroup, ChipIconCell, chipCellClassName } from "./schedule-chips";

const ALL = "all";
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

export interface PtiSchedulesBoardProps {
  /** Where a card navigates — app-relative; defaults to the Fleet > PTI schedules route. */
  basePath?: string;
}

/**
 * Fleet > PTI > Recurring (Figma 2264:181744): recurring schedules as 68px
 * cards — name over template on a tinted first cell, then the start→end window
 * with its day span and repeat weekdays, the driver count, and the active pill.
 * A card's name cell opens the schedule's page; the rest of the card is inert.
 *
 * One-time schedules are deliberately absent: they surface on the One time tab
 * as the occurrences they generate. `GET /fleet/pti-schedules` takes neither a
 * `schedule_type` nor a search param, so both narrowings are client-side over
 * the (unpaged) list.
 */
export function PtiSchedulesBoard({ basePath }: PtiSchedulesBoardProps = {}) {
  const router = useScopedRouter();
  const root = basePath ?? "/fleet/pti/schedules";

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"active" | "inactive" | typeof ALL>(ALL);
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<PTIScheduleRead | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PTIScheduleRead | null>(null);

  const { data, isLoading } = usePtiSchedulesQuery({
    isActive: status === ALL ? undefined : status === "active",
  });
  const deleteMutation = useDeletePtiScheduleMutation();
  const canCreate = useCan(PERMISSIONS.PTI_CREATE);
  const showCompany = useShowCompanyColumn();

  const recurring = useMemo(
    () => (data ?? []).filter((schedule) => schedule.schedule_type === "recurring"),
    [data],
  );

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return recurring;
    return recurring.filter((schedule) =>
      [schedule.template_name, schedule.name]
        .filter(Boolean)
        .some((field) => field!.toLowerCase().includes(term)),
    );
  }, [recurring, search]);

  const handleDelete = async (schedule: PTIScheduleRead) => {
    try {
      await deleteMutation.mutateAsync(schedule.uuid);
      showSuccessToast("Schedule deleted");
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      {/* Section header (Figma 2264:181759): 60px row of 36px controls. */}
      <div className="flex min-h-[60px] shrink-0 items-center justify-between gap-2 py-3">
        <p className="text-lg font-semibold text-label">Recurring</p>

        <div className="flex items-center gap-2">
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Templates search..."
            aria-label="Search recurring PTI by template"
            className="w-[220px]"
          />

          <Select
            value={status}
            onValueChange={(value) => setStatus(value as "active" | "inactive" | typeof ALL)}
          >
            <SelectTrigger
              className="h-9 w-[200px] rounded-[10px] border-line shadow-none"
              aria-label="Filter by status"
            >
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>

          {canCreate ? (
            <Button
              className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
              onClick={() => setAddOpen(true)}
            >
              <IconPlus className="mr-1.5 size-4" />
              Recurring PTI
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {isLoading ? (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-[68px] w-full rounded-2xl" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <Empty className="flex-1">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Calendar />
              </EmptyMedia>
              <EmptyTitle>
                {recurring.length === 0
                  ? "No recurring PTI yet"
                  : "No recurring PTI matches this search"}
              </EmptyTitle>
              <EmptyDescription>
                {recurring.length === 0
                  ? "Assign an inspection template to drivers on a repeating cadence."
                  : "Try a different template or schedule name."}
              </EmptyDescription>
            </EmptyHeader>
            {recurring.length === 0 && canCreate ? (
              <EmptyContent>
                <Button className="cursor-pointer" onClick={() => setAddOpen(true)}>
                  <IconPlus className="mr-1.5 size-4" />
                  Recurring PTI
                </Button>
              </EmptyContent>
            ) : null}
          </Empty>
        ) : (
          <div className="flex flex-col gap-2">
            {rows.map((schedule) => (
              <ScheduleRow
                key={schedule.uuid}
                schedule={schedule}
                onOpen={() => router.push(`${root}/${schedule.uuid}`)}
                onEdit={() => setEditing(schedule)}
                onDelete={() => setPendingDelete(schedule)}
                showCompany={showCompany}
              />
            ))}
          </div>
        )}
      </div>

      <PtiScheduleDialog open={addOpen} onOpenChange={setAddOpen} defaultScheduleType="recurring" />

      {/* Editing runs through the same modal as creating — the record's cadence
          decides which fields it shows. */}
      <PtiScheduleDialog
        open={editing !== null}
        onOpenChange={(open) => (!open ? setEditing(null) : undefined)}
        schedule={editing}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => (!open ? setPendingDelete(null) : undefined)}
        title="Delete this schedule?"
        description={
          <>{pendingDelete?.name} will be removed. Existing occurrences are not affected.</>
        }
        onConfirm={() => {
          if (pendingDelete) void handleDelete(pendingDelete);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}

function ScheduleRow({
  schedule,
  onOpen,
  onEdit,
  onDelete,
  showCompany,
}: {
  schedule: PTIScheduleRead;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
  /** Several companies on the board — a cell after the name names the schedule's company. */
  showCompany: boolean;
}) {
  const span = daySpan(schedule.start_date, schedule.end_date);
  const days = (schedule.days_of_week ?? []).slice().sort((a, b) => a - b);
  const driverCount = schedule.drivers?.length ?? 0;

  return (
    <div className="group flex h-[68px] w-full shrink-0 items-center overflow-hidden rounded-2xl border border-line bg-surface">
      {/* Only the name cell opens the schedule — the rest of the card is inert,
          so the cadence and driver chips can be read without navigating. */}
      <button
        type="button"
        onClick={onOpen}
        className="flex h-full w-[278px] shrink-0 cursor-pointer flex-col justify-center overflow-hidden border-r border-line bg-surface-card p-3 text-left outline-none hover:bg-surface-tertiary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <span className="w-full truncate text-sm/[22px] font-medium text-label">
          {schedule.name}
        </span>
        <span className="w-full truncate text-sm/[22px] font-medium text-label-secondary">
          {schedule.template_name ?? "—"}
        </span>
      </button>

      {showCompany ? (
        <div className="flex h-full w-[180px] min-w-0 shrink-0 items-center overflow-hidden border-r border-line px-4 py-3">
          <CompanyBadge company={schedule.company} narrowOnClick />
        </div>
      ) : null}

      <div className="flex h-full w-[540px] min-w-0 shrink-0 items-center gap-1 overflow-hidden border-r border-line px-4 py-3">
        <ChipGroup>
          <ChipIconCell>
            <Calendar className="size-4" strokeWidth={1.5} aria-hidden />
          </ChipIconCell>
          <span className={chipCellClassName}>
            <span className="tabular-nums">{schedule.start_date ?? "—"}</span>
            <IconArrowNarrowRight className="size-4 text-label-secondary" aria-hidden />
            <span className="tabular-nums">{schedule.end_date ?? "Open-ended"}</span>
          </span>
          {span === null ? null : (
            <span className={chipCellClassName}>
              {span} {span === 1 ? "day" : "days"}
            </span>
          )}
        </ChipGroup>

        <ChipGroup>
          {days.length === 0 ? (
            <span className={chipCellClassName}>Daily</span>
          ) : (
            days.map((day) => (
              <span key={day} className={cn(chipCellClassName, "w-10")}>
                {WEEKDAYS.find((weekday) => weekday.value === day)?.short ?? day}
              </span>
            ))
          )}
        </ChipGroup>
      </div>

      <div className="flex h-full min-w-0 flex-1 items-center overflow-hidden px-4 py-3">
        <ChipGroup>
          <ChipIconCell>
            <IconUsers01 className="size-4" aria-hidden />
          </ChipIconCell>
          <span className={chipCellClassName}>
            {schedule.target_all_drivers
              ? "All drivers"
              : `${driverCount} ${driverCount === 1 ? "driver" : "drivers"}`}
          </span>
        </ChipGroup>
      </div>

      {/* `min-w`, not a fixed 140px: the design's width holds for the common
          "Active" pill, and a wider label plus the delete affordance can push it. */}
      <div className="flex h-full min-w-[140px] shrink-0 items-center justify-end gap-2 border-l border-line px-4 py-3">
        {/* Off-design: editing the rule and deleting it live here — revealed on
            hover, leaving the card reading as the design at rest. */}
        <Can permission={PERMISSIONS.PTI_UPDATE}>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Edit ${schedule.name}`}
            onClick={onEdit}
            className="size-7 shrink-0 cursor-pointer text-label-tertiary opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 hover:text-label"
          >
            <IconEdit02 className="size-4" />
          </Button>
        </Can>
        <Can permission={PERMISSIONS.PTI_DELETE}>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Delete ${schedule.name}`}
            onClick={onDelete}
            className="size-7 shrink-0 cursor-pointer text-label-tertiary opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 hover:text-accent-red"
          >
            <IconTrash01 className="size-4" />
          </Button>
        </Can>

        <span
          className={cn(
            "inline-flex h-8 shrink-0 items-center rounded-xl border border-line bg-surface px-3 text-sm/[18px] font-medium whitespace-nowrap",
            schedule.is_active ? "text-accent-blue" : "text-label-secondary",
          )}
        >
          {schedule.is_active ? "Active" : "Inactive"}
        </span>
      </div>
    </div>
  );
}

export default PtiSchedulesBoard;
