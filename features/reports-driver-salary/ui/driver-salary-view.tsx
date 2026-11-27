"use client";

import { useCallback, useMemo, useState } from "react";

import { useUrlDateRange, useUrlParam } from "@/shared/hooks";
import { DateRangePicker, PillTabs, type PillTabItem } from "@/shared/ui";

import {
  defaultSalaryRange,
  isPayoutGridRangeTooLong,
  MAX_PAYOUT_GRID_DAYS,
  parseSalaryView,
  salaryRangeParams,
  type SalaryView,
} from "../lib/salary-params";
import { DriverPayoutDialog } from "./driver-payout-dialog";
import type { SalaryExportProps } from "./export-props";
import { PayoutGridTable } from "./payout-grid-table";
import { SalaryReportTable } from "./salary-report-table";

/** `?view=payout` — the Salary payout tab; without it, the Salary report. */
const VIEW_PARAM = "view";
/** `?driver=<uuid>` — the driver whose statements are open. */
const DRIVER_PARAM = "driver";
/** `?from=&to=` — the dates. */
const FROM_PARAM = "from";
const TO_PARAM = "to";

// Named in full: on Drivers payable the same two names are tabs of the page.
const VIEW_TABS: readonly PillTabItem<SalaryView>[] = [
  { value: "report", label: "Salary report" },
  { value: "payout", label: "Salary payout" },
];

export interface DriverSalaryViewProps {
  /** The `salary_report` export — the Salary report tab's toolbar button. */
  reportExport?: SalaryExportProps;
  /** The `salary_payout` export — the driver detail's button. */
  payoutExport?: SalaryExportProps;
  /**
   * Put in front of the view's four URL params (`view`, `driver`, `from`,
   * `to`) on a page that is not the view's own. Drivers payable passes
   * `report_`: its other tabs keep their own params beside these, and a bare
   * `?driver=` there is the legacy link `EntityDetailPanels` forwards to the
   * driver's page — the statements dialog would open and leave at once.
   */
  paramPrefix?: string;
  /**
   * The view, when the host picks it: on Drivers payable "Salary report" and
   * "Salary payout" are tabs of the page itself. Given, the view's own switch
   * and its `?view=` param are left out, and `onViewChange` is how the report
   * asks for the other one ("Open Salary payout").
   */
  view?: SalaryView;
  onViewChange?: (view: SalaryView) => void;
}

/**
 * Driver salary: the report (one row per driver, by pay period) and the payout
 * grid (one column per pay date) as two tabs over one date range, and a
 * driver's statements for the same dates opened from a row of either. The
 * tab, the dates and the open driver all live in the URL
 * (`?view=&from=&to=&driver=`, each behind `paramPrefix` when one is given), so
 * the page survives a reload and travels in a link. A host with tabs of its
 * own passes `view` and shows the two as its tabs instead.
 */
export function DriverSalaryView({
  reportExport,
  payoutExport,
  paramPrefix = "",
  view: hostView,
  onViewChange,
}: DriverSalaryViewProps = {}) {
  const [range, setRange] = useUrlDateRange(defaultSalaryRange, {
    fromKey: `${paramPrefix}${FROM_PARAM}`,
    toKey: `${paramPrefix}${TO_PARAM}`,
  });
  const [viewParam, setViewParam] = useUrlParam(`${paramPrefix}${VIEW_PARAM}`, {
    method: "replace",
    native: true,
  });
  const [driverUuid, setDriverUuid] = useUrlParam(`${paramPrefix}${DRIVER_PARAM}`, {
    native: true,
  });
  // The name of the row that opened the detail; after a reload the detail brings its own.
  const [openedName, setOpenedName] = useState<string | null>(null);

  const hostPicksView = hostView !== undefined;
  const view = hostView ?? parseSalaryView(viewParam);
  const setView = useCallback(
    (next: SalaryView) => {
      if (hostPicksView) onViewChange?.(next);
      else setViewParam(next === "report" ? null : next);
    },
    [hostPicksView, onViewChange, setViewParam],
  );
  const params = useMemo(() => salaryRangeParams(range), [range]);

  const openDriver = useCallback(
    (uuid: string, name: string) => {
      setOpenedName(name);
      setDriverUuid(uuid);
    },
    [setDriverUuid],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
        {hostPicksView ? null : (
          <PillTabs
            items={VIEW_TABS}
            value={view}
            onChange={setView}
            itemClassName="w-[130px]"
            ariaLabel="Driver salary view"
          />
        )}
        {/* One from–to control. The report matches the dates by pay period,
            the payout grid by pay date — and takes a year at most, which the
            picker holds a range to. */}
        <DateRangePicker
          value={range}
          onChange={setRange}
          maxDays={view === "payout" ? MAX_PAYOUT_GRID_DAYS : undefined}
          ariaLabel="Dates"
        />
      </div>

      {view === "report" ? (
        <SalaryReportTable
          params={params}
          onOpenDriver={openDriver}
          onOpenPayout={() => setView("payout")}
          tableExport={reportExport}
        />
      ) : (
        <PayoutGridTable
          params={params}
          rangeTooLong={isPayoutGridRangeTooLong(range)}
          onOpenDriver={openDriver}
        />
      )}

      <DriverPayoutDialog
        driverUuid={driverUuid}
        driverName={openedName}
        params={params}
        onClose={() => setDriverUuid(null)}
        tableExport={payoutExport}
      />
    </div>
  );
}
