"use client";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { cn } from "@/shared/lib/cn";
import { DateField, useShowCompanyColumn } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { EntitySelect } from "@/shared/ui/entity-select/entity-select";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

import { useInfinitePtiOccurrencesQuery } from "../hooks/use-pti-occurrences";
import { OCCURRENCE_STATUS_OPTIONS } from "../model/labels";
import type { PTIOccurrenceStatus } from "../model/types";
import { PtiScheduleDialog } from "./pti-schedule-dialog";
import { getPtiOccurrencesColumns } from "./pti-occurrences-columns";

const ALL = "all";

/** 36px toolbar controls on a 10px radius (design-refresh filter row). */
const toolbarControlClassName = "h-9 w-[200px] rounded-[10px] border-line shadow-none";

export interface PtiOccurrencesBoardProps {
  basePath?: string;
  /**
   * Lock the list to one driver (the driver detail page's Fleet tab). The
   * driver picker and the Driver column both go — they would just repeat the
   * host page's subject.
   */
  driverUuid?: string;
  /**
   * Drop the toolbar — section title, filters and the create CTA — leaving a
   * bare table, for hosts that embed the list as one section.
   */
  hideToolbar?: boolean;
  /**
   * Size the grid to its rows instead of filling the host's height. It still
   * shrinks and scrolls once the rows exceed a height the host caps.
   */
  autoHeight?: boolean;
}

export function PtiOccurrencesBoard({
  basePath,
  driverUuid: scopedDriverUuid,
  hideToolbar = false,
  autoHeight = false,
}: PtiOccurrencesBoardProps = {}) {
  const canCreate = useCan(PERMISSIONS.PTI_CREATE);
  const root = basePath ?? "/fleet/pti/inspections";

  const [status, setStatus] = useState<PTIOccurrenceStatus | typeof ALL>(ALL);
  const [pickedDriverUuid, setPickedDriverUuid] = useState<string | null>(null);
  const [dueDate, setDueDate] = useState("");
  const [addOpen, setAddOpen] = useState(false);

  const driverUuid = scopedDriverUuid ?? pickedDriverUuid;
  const setDriverUuid = setPickedDriverUuid;

  const { rows, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfinitePtiOccurrencesQuery({
      status: status === ALL ? undefined : status,
      driver_uuid: driverUuid ?? undefined,
      due_date: dueDate || undefined,
    });

  // Driver column only when the board isn't already scoped to one driver —
  // the unscoped Fleet > PTI "One time" list spans every driver and needs it;
  // an embedded driver-scoped host (the driver detail page's Fleet tab) would
  // just repeat its own subject.
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () =>
      getPtiOccurrencesColumns(root, {
        showReference: !hideToolbar,
        hideDriver: Boolean(scopedDriverUuid),
        showTemplate: !hideToolbar,
        // A driver-scoped host shows one driver's PTIs — one company's.
        showCompany: showCompany && !scopedDriverUuid,
      }),
    [root, hideToolbar, scopedDriverUuid, showCompany],
  );

  // Figma 2255:180880 draws the cluster as date → drivers → statuses, then the
  // table-settings gear and the create CTA. The date filter stays our own
  // calendar field rather than the design's day pager.
  const filters = (
    <div className="flex flex-wrap items-center gap-2">
      <DateField
        value={dueDate}
        onChange={setDueDate}
        placeholder="Any date"
        iconPosition="end"
        className={cn(toolbarControlClassName, "w-[180px] font-medium")}
      />

      {scopedDriverUuid ? null : (
        <EntitySelect
          entityType="driver"
          value={driverUuid}
          onChange={setDriverUuid}
          allowNone
          placeholder="All drivers"
          className={toolbarControlClassName}
        />
      )}

      <Select
        value={status}
        onValueChange={(v) => setStatus(v as PTIOccurrenceStatus | typeof ALL)}
      >
        <SelectTrigger className={toolbarControlClassName} aria-label="Filter by status">
          <SelectValue placeholder="All statuses" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>All statuses</SelectItem>
          {OCCURRENCE_STATUS_OPTIONS.map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <div className={cn("flex min-h-0 w-full flex-col", autoHeight ? "max-h-full" : "h-full")}>
      <DataGridTable
        autoHeight={autoHeight}
        tableId={scopedDriverUuid ? "pti-occurrences-driver" : "pti-occurrences"}
        emptyState={scopedDriverUuid ? "No inspections for this driver." : undefined}
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        // Section look (Figma 2264:181242): ruled columns inside the grid frame.
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        renderToolbar={hideToolbar ? () => null : undefined}
        renderToolbarLeft={() => <p className="text-lg font-semibold text-label">One time</p>}
        renderToolbarRight={() => filters}
        renderToolbarAfterSettings={
          hideToolbar || !canCreate ? undefined : (
            <Button
              className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
              onClick={() => setAddOpen(true)}
            >
              <Plus className="mr-1.5 size-4" />
              One time PTI
            </Button>
          )
        }
      />

      {hideToolbar ? null : <PtiScheduleDialog open={addOpen} onOpenChange={setAddOpen} />}
    </div>
  );
}

export default PtiOccurrencesBoard;
