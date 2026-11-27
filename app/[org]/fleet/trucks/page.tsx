"use client";

import { Suspense, useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import {
  BindersTable,
  TrucksTable,
  TRUCK_EXPORT_COLUMNS,
  type TruckRow,
  type TruckTabFilter,
} from "@/features/trucks";
import { trucksTrucksQueryConfig } from "@/shared/api/generated/trucks/trucks";
import { supportsFilter, useQueryConfig } from "@/shared/ui/query-filters";
import { toolbarDropdownTriggerClass } from "@/shared/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconChevronDown } from "@/shared/ui/icons";
import { SectionPage, SectionPageHeader } from "@/shared/ui/section-page";
import { EntityDetailPanels } from "@/widgets/entity-detail-panels";
import { useTabbedTableToolbar } from "@/widgets/section-table-command-bar";
import { PoolAssignButton, useAssetAssignmentDialogs } from "@/widgets/asset-assignment";
import { useScopedHref } from "@/shared/tenancy";
import { EXPORT_TABLE_KEYS, useTableExport } from "@/features/data-export";
import { ImportButton } from "@/features/imports";

const TAB_PARAM = "tab";
const SHOW_PARAM = "show";

/**
 * Two views of the fleet's trucks: the trucks list and the cab binders (§38) —
 * Binders is its own endpoint (`GET /fleet/binders`), so its tab swaps the
 * table rather than narrowing this one (`?tab=binders`, which deep links keep).
 */
const TRUCK_VIEW_TABS = [
  { value: "trucks", label: "Trucks" },
  { value: "binders", label: "Binders" },
] as const;

type TruckView = (typeof TRUCK_VIEW_TABS)[number]["value"];

/**
 * The trucks list's Show dropdown (QF-15) — every option is a filter clause:
 * a `status`, or the organization's unassigned pool (`in_pool`;
 * `company.uuid $isnull` is not supported). `?show=pool` and `?company=` live
 * side by side in the URL. These were tabs once (`?tab=available`…); such a
 * link still opens its option.
 */
const TRUCK_SHOW_OPTIONS: readonly {
  value: string;
  label: string;
  filters: TruckTabFilter | null;
}[] = [
  { value: "all", label: "All trucks", filters: null },
  { value: "available", label: "Available", filters: { status: { $eq: "available" } } },
  { value: "in-use", label: "In use", filters: { status: { $eq: "in_use" } } },
  { value: "maintenance", label: "Maintenance", filters: { status: { $eq: "maintenance" } } },
  {
    value: "out-of-service",
    label: "Out of service",
    filters: { status: { $eq: "out_of_service" } },
  },
  { value: "unavailable", label: "Unavailable", filters: { status: { $eq: "unavailable" } } },
  { value: "pool", label: "Unassigned pool", filters: { in_pool: { $eq: true } } },
];

/**
 * Figma 1678:120918 — the same shell as HR > Drivers, Fuel > Transactions and
 * Tolls: a 55px page header over the table, both running edge to edge, so the
 * header's rule spans the full width (the tenant shell's padding is cancelled
 * here and reapplied around the content).
 *
 * The Fleet section tabs are gone: the design shows the title alone, and the
 * sidebar already lists every Fleet page (Trucks, Trailers, Work Orders,
 * Issues, Maintenance, PTI), so it carries the navigation.
 *
 * "Add truck" routes to the create wizard (`./trucks/new`) rather than opening
 * a drawer — the flow spans two steps (Figma 1686:121777). A pool row's
 * inline Assign opens the company-assignment dialog mounted here.
 */
export default function TrucksPage() {
  const scopedHref = useScopedHref();
  const searchParams = useSearchParams();

  // The pool option only exists once the backend advertises the filter — a
  // clause it drops would list every truck under "Unassigned pool". While the
  // config loads, a `?show=pool` deep link keeps its option (the table holds
  // the request until the clause is confirmed) instead of flashing "All" and
  // fetching every truck first.
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "trucks",
    trucksTrucksQueryConfig,
  );
  const tabParam = searchParams.get(TAB_PARAM);
  // An old `?tab=available` link names a Show option, not a view.
  const legacyShow = tabParam && tabParam !== "binders" && tabParam !== "trucks" ? tabParam : null;
  const showParam = searchParams.get(SHOW_PARAM) ?? legacyShow;
  const supportsPool = supportsFilter(queryConfig, "in_pool", "$eq");
  const keepPoolOption = supportsPool || (isConfigLoading && showParam === "pool");
  const showOptions = useMemo(
    () => TRUCK_SHOW_OPTIONS.filter((option) => option.value !== "pool" || keepPoolOption),
    [keepPoolOption],
  );
  const view: TruckView = tabParam === "binders" ? "binders" : "trucks";
  const show = showOptions.find((option) => option.value === showParam)?.value ?? "all";
  const tabFilter = showOptions.find((option) => option.value === show)?.filters ?? null;

  const router = useRouter();
  const pathname = usePathname();
  const setShow = useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next === "all") params.delete(SHOW_PARAM);
      else params.set(SHOW_PARAM, next);
      if (legacyShow) params.delete(TAB_PARAM);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [searchParams, legacyShow, router, pathname],
  );

  const { onExport, onExportAll, isExportDisabled } = useTableExport(
    EXPORT_TABLE_KEYS.trucks,
    TRUCK_EXPORT_COLUMNS,
  );

  const renderToolbar = useTabbedTableToolbar({
    param: TAB_PARAM,
    tabs: TRUCK_VIEW_TABS,
    activeTab: view,
    ariaLabel: "Truck views",
    variant: "underline",
    // The toolbar's left cluster (Filters, Show) sits on the left beside the
    // tabs; search, export and Add truck stay at the far right.
    stretchToolbar: true,
  });

  const { open: openAssignment, dialogs: assignmentDialogs } = useAssetAssignmentDialogs("truck");
  const renderPoolAction = useCallback(
    (row: TruckRow) => (
      <PoolAssignButton
        kind="truck"
        onClick={() =>
          openAssignment("assign", { uuid: row.id, label: row.truckNumber, company: null })
        }
      />
    ),
    [openAssignment],
  );

  return (
    <SectionPage>
      <EntityDetailPanels />

      <SectionPageHeader title="Trucks" />

      <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
        <Suspense fallback={<div>Loading…</div>}>
          {view === "binders" ? (
            <BindersTable renderToolbar={renderToolbar} />
          ) : (
            <TrucksTable
              newTruckHref={scopedHref("/fleet/trucks/new")}
              tabFilter={tabFilter}
              renderToolbar={renderToolbar}
              onExport={onExport}
              onExportAll={onExportAll}
              isExportDisabled={isExportDisabled}
              renderToolbarEnd={<ImportButton kind="truck" invalidateKeys={[["trucks"]]} />}
              renderPoolAction={renderPoolAction}
              renderToolbarStart={
                <Select value={show} onValueChange={setShow}>
                  <SelectTrigger
                    aria-label="Show"
                    icon={IconChevronDown}
                    className={toolbarDropdownTriggerClass}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {showOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              }
            />
          )}
        </Suspense>
      </div>
      {assignmentDialogs}
    </SectionPage>
  );
}
