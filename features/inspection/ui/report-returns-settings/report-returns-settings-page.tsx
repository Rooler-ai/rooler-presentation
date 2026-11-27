"use client";

import { useMemo, useState } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { PillTabs, ReportingBoundary, SearchField, type PillTabItem } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingsPageHeader, SettingsSection } from "@/shared/ui/settings-page";

import { useReturnPoliciesQuery } from "../../hooks/use-close-out";
import { ReportReturnPolicyDialog } from "./report-return-policy-dialog";
import {
  countReportReturnRows,
  filterReportReturnRows,
  mergeReportReturnRows,
  type ReportReturnFilter,
  type ReportReturnRow,
} from "./report-returns-lib";
import { ReportReturnsTable } from "./report-returns-table";

const FILTER_LABEL: Record<ReportReturnFilter, string> = {
  all: "All",
  asks: "Asks",
  does_not_ask: "Doesn't ask",
  unanswered: "Not answered",
};

const FILTERS: readonly ReportReturnFilter[] = ["all", "asks", "does_not_ask", "unanswered"];

/**
 * Administration › Safety › Roadside report returns
 * (`docs/guides/fleet/02-truck-inspections-repairs.md`, "Per-state policy"):
 * every US state with the company's answer to "does it ask for the signed
 * roadside report back?". Close-out reads this after the repairs are signed —
 * "asks" emails the report to the saved agency, "doesn't ask" keeps it on file,
 * and an unanswered state is asked inline on the inspection. Editing needs
 * `inspection:update`; everyone with `inspection:read` sees the list.
 */
export function ReportReturnsSettingsPage() {
  const canEdit = useCan(PERMISSIONS.INSPECTION_UPDATE);
  const query = useReturnPoliciesQuery();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ReportReturnFilter>("all");
  const [editing, setEditing] = useState<ReportReturnRow | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const rows = useMemo(() => mergeReportReturnRows(query.data), [query.data]);
  const counts = useMemo(() => countReportReturnRows(rows), [rows]);
  const visible = useMemo(
    () => filterReportReturnRows(rows, { search, filter }),
    [rows, search, filter],
  );
  const filterItems: PillTabItem<ReportReturnFilter>[] = FILTERS.map((value) => ({
    value,
    label: FILTER_LABEL[value],
    count: counts[value],
  }));

  const onEdit = (row: ReportReturnRow) => {
    setEditing(row);
    setDialogOpen(true);
  };

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4 pb-6">
      <SettingsPageHeader
        title="Roadside report returns"
        description="Some states want the signed inspection report sent back once the repairs are done. Set each state's answer once — close-out then emails the report to the agency, or keeps it on file."
      />

      <SettingsSection
        title="States"
        description={
          canEdit
            ? "A state not answered yet is asked on its first signed report. Saving an answer also updates that state's signed reports that haven't been sent."
            : "You can view these answers. Changing them needs permission to update inspections."
        }
        action={
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Search states or agencies"
            aria-label="Search states"
            className="w-[240px]"
          />
        }
        notice={
          <PillTabs
            items={filterItems}
            value={filter}
            onChange={setFilter}
            ariaLabel="Filter by answer"
            className="self-start"
          />
        }
      >
        {query.isPending ? (
          <div className="flex flex-col gap-2 p-4" aria-busy>
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : query.isError ? (
          <div className="p-4">
            <CompactErrorFallback
              message="Couldn't load the states' answers."
              onRetry={() => void query.refetch()}
            />
          </div>
        ) : (
          <ReportingBoundary name="report-returns-table" variant="compact">
            <ReportReturnsTable rows={visible} canEdit={canEdit} onEdit={onEdit} />
          </ReportingBoundary>
        )}
      </SettingsSection>

      {canEdit ? (
        <ReportingBoundary name="report-return-policy-dialog" variant="compact">
          <ReportReturnPolicyDialog row={editing} open={dialogOpen} onOpenChange={setDialogOpen} />
        </ReportingBoundary>
      ) : null}
    </div>
  );
}
