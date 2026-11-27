"use client";

import { useMemo, useState } from "react";
import { addWeeks, endOfWeek, format, startOfWeek, subWeeks } from "date-fns";
import { ArrowLeft, Plus } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { WeekRangePicker } from "@/shared/ui/week-range-picker";
import { PillTabs } from "@/shared/ui/pill-tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { EntitySelect } from "@/shared/ui/entity-select";
import { QueryFilterError } from "@/shared/ui/query-filters";
import {
  useSelectedCompanyUuids,
  useSingleCompanyId,
  useTargetCompanyUuid,
  withCompanyUuid,
} from "@/shared/tenancy";
import type { VendorBillPreview } from "@/shared/api/generated/models";

import { useOwnerBillCandidatesQuery } from "../hooks/use-owner-bill-candidates-query";
import { useCreateBillsBatchMutation } from "../hooks/use-bills-batch-mutations";
import { getCreateBillsBatchColumns } from "./create-bills-batch-columns";

const ISO = (date: Date) => format(date, "yyyy-MM-dd");
const toMonday = (date: Date) => startOfWeek(date, { weekStartsOn: 1 });
const toSunday = (date: Date) => endOfWeek(date, { weekStartsOn: 1 });

const EARNINGS_TABS = [
  { value: "all", label: "All" },
  { value: "earned", label: "Earned only" },
] as const;

const AVAILABILITY_TABS = [
  { value: "all", label: "All" },
  { value: "available", label: "Available only" },
] as const;

const CONTRACT_OPTIONS = [
  { value: "all", label: "Any contract" },
  { value: "active", label: "Active contract" },
  { value: "inactive", label: "Inactive contract" },
] as const;

export interface CreateBillsBatchViewProps {
  /** Called with the new batch's uuid so the page can navigate to its detail. */
  onCreated: (batchUuid: string) => void;
  onCancel: () => void;
}

/**
 * New bills batch — the bills counterpart of `CreatePayrollRunView`: a period
 * picker over a candidate grid, one row per owner-operator, with a right-
 * aligned "Generate" CTA driven by the grid's own selection. `POST /bills/batches`
 * is, in its own words, "the twin of `POST /payroll-runs`" — same period +
 * uuid-list shape, so this screen mirrors the run screen's shape too.
 *
 * A batch is one company's (its vendors, numbering and period): under several /
 * all companies the company is picked first — the candidate request waits for
 * it — and the pick never rewrites `?company=`.
 */
export function CreateBillsBatchView({ onCreated, onCancel }: CreateBillsBatchViewProps) {
  const [weekDate, setWeekDate] = useState(() => new Date());
  const [earningsFilter, setEarningsFilter] =
    useState<(typeof EARNINGS_TABS)[number]["value"]>("all");
  const [availabilityFilter, setAvailabilityFilter] =
    useState<(typeof AVAILABILITY_TABS)[number]["value"]>("all");
  const [contract, setContract] = useState<(typeof CONTRACT_OPTIONS)[number]["value"]>("all");

  const periodStart = ISO(toMonday(weekDate));
  const periodEnd = ISO(toSunday(weekDate));

  const singleCompanyId = useSingleCompanyId();
  const selectedCompanyUuids = useSelectedCompanyUuids();
  const [pickedCompany, setPickedCompany] = useState<string | null>(null);
  // Under one company a stale pick must not outlive a header narrowing.
  const targetCompanyUuid = useTargetCompanyUuid(singleCompanyId ? null : pickedCompany);
  const needsCompanyPick = targetCompanyUuid === null;

  const {
    candidates,
    isFetching,
    isError: isCandidatesError,
    error: candidatesError,
    refetch: refetchCandidates,
  } = useOwnerBillCandidatesQuery({
    companyUuid: targetCompanyUuid,
    periodStart,
    periodEnd,
    withEarningsOnly: earningsFilter === "earned",
    availableOnly: availabilityFilter === "available",
    contract: contract === "all" ? undefined : contract,
  });

  const rows: VendorBillPreview[] = candidates;

  const columns = useMemo(() => getCreateBillsBatchColumns(), []);

  const createMutation = useCreateBillsBatchMutation();

  const handleGenerate = (vendorUuids: string[]) => {
    if (vendorUuids.length === 0) return;
    createMutation.mutate(
      withCompanyUuid(
        { period_start: periodStart, period_end: periodEnd, vendor_uuids: vendorUuids },
        targetCompanyUuid,
        singleCompanyId,
      ),
      {
        onSuccess: (batch) => {
          showSuccessToast(`Bills batch created for ${periodStart} – ${periodEnd}.`);
          onCreated(batch.uuid);
        },
        onError: (error) =>
          showApiErrorToast(error, "Could not generate the bills batch. Try again."),
      },
    );
  };

  // Right-aligned CTA (mirrors the payroll-run screen): always visible,
  // disabled until rows are picked. `vendorUuids` come from the grid's live
  // selection.
  const renderGenerateButton = (vendorUuids: string[]) => (
    <Button
      className="h-9 rounded-[10px] px-4 shadow-none"
      onClick={() => handleGenerate(vendorUuids)}
      disabled={createMutation.isPending || needsCompanyPick || vendorUuids.length === 0}
    >
      <Plus className="mr-1.5 size-4" />
      {createMutation.isPending ? "Generating…" : "Generate batch"}
    </Button>
  );

  const toolbarLeft = (
    <div className="flex items-center gap-2.5">
      {singleCompanyId === null ? (
        <EntitySelect
          entityType="company"
          value={targetCompanyUuid}
          onChange={setPickedCompany}
          params={{ only: selectedCompanyUuids ?? undefined }}
          placeholder="Pick the batch company"
          className="w-[220px]"
        />
      ) : null}
      <WeekRangePicker
        variant="bordered"
        date={weekDate}
        onDateChange={setWeekDate}
        onPrevious={() => setWeekDate((d) => subWeeks(d, 1))}
        onNext={() => setWeekDate((d) => addWeeks(d, 1))}
      />
      <Select
        value={contract}
        onValueChange={(value) => setContract(value as (typeof CONTRACT_OPTIONS)[number]["value"])}
      >
        <SelectTrigger className="h-9 w-[170px] rounded-[10px] border-line shadow-none">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {CONTRACT_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <PillTabs items={EARNINGS_TABS} value={earningsFilter} onChange={setEarningsFilter} />
      <PillTabs
        items={AVAILABILITY_TABS}
        value={availabilityFilter}
        onChange={setAvailabilityFilter}
      />
    </div>
  );

  return (
    // Full-bleed shell matching the AP create-run screen: cancel the tenant
    // padding, then re-inset by 16px; the 54px title bar carries a back arrow
    // (returns to Batches).
    <div className="-mx-4 -mt-4 flex h-[calc(100vh-7.5rem)] min-h-0 flex-col md:-mx-6 lg:-mx-8 lg:-mt-6 lg:h-[calc(100vh-7rem)]">
      <button
        type="button"
        onClick={onCancel}
        className="flex h-[54px] shrink-0 items-center gap-2 border-b border-line px-4 text-left transition-colors hover:bg-surface-secondary"
      >
        <ArrowLeft className="size-6 shrink-0 text-label" aria-hidden />
        <span className="text-xl/8 font-medium text-label">New bills batch</span>
      </button>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4">
        <QueryFilterError
          isError={isCandidatesError}
          error={candidatesError}
          fallback="Failed to load owner-operators"
          onRetry={() => void refetchCandidates()}
          isRetrying={isFetching}
        />
        <DataGridTable
          tableId="bills-create-batch"
          enableSelection={!needsCompanyPick}
          emptyState={needsCompanyPick ? "Pick the batch company first." : undefined}
          disableBulkActionsBar
          virtualized={false}
          // Size the grid to its rows instead of filling the page, same
          // reasoning as the payroll-run screen.
          autoHeight
          compactLayout
          toolbarVariant="bar"
          enableUserColumnPinLeft={false}
          enableUserColumnPinRight={false}
          renderToolbarLeft={() => toolbarLeft}
          columns={columns}
          data={rows}
          getRowId={(row) => row.uuid}
          isLoading={isFetching}
          renderToolbarAfterSettings={(table) =>
            renderGenerateButton(
              table.getFilteredSelectedRowModel().rows.map((row) => row.original.uuid),
            )
          }
        />
      </div>
    </div>
  );
}
