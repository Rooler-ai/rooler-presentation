"use client";

import { useState, type ReactNode } from "react";

import { formatPayRateBreakdown } from "@/shared/lib/pay-rate-breakdown";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { type PaymentFormValues } from "@/shared/schemas";
import { cn } from "@/shared/lib/cn";
import {
  ConfirmDialog,
  GridRowIconButton,
  GridTable,
  gridTableBodyCellClass,
  gridTableHeadCellClass,
} from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { IconEdit02, IconPlus, IconTrash01 } from "@/shared/ui/icons";

import {
  useRemoveTripLineMutation,
  useSaveTripLineMutation,
  useTripFinancialsQuery,
  useTripSettlementQuery,
} from "../../hooks";
import { TripStatus } from "@/shared/api/generated/models";

import type { TripFinancialLine, TripLinehaul } from "../../api/trip";
import type { Load, LoadTrip } from "../../model/types";
import { formatMoneyExact } from "./formatters";
import { PaymentDialog, type PaymentTab } from "./payment-dialog";
import { TripLinehaulRecalculateAction } from "./trip-linehaul-recalculate-action";

const TAB_TITLES: Record<PaymentTab, string> = {
  pay: "Pay",
  charge: "Charge",
  accessory: "Accessory",
};

/**
 * A money line of the panel — everything comes from
 * `/trips/{uuid}/financials` (trips domain only: the load page is used by
 * dispatchers without accounting permissions, so it must never call
 * `/accounting/*`).
 */
export interface EarningsLine {
  uuid: string;
  tab: PaymentTab;
  driverUuid: string;
  driverName: string;
  /** The financial-type name from the line's `financial_type` (BAC-285). */
  typeLabel: string | null;
  /** Financial-type uuid — pre-selects the picker when editing. */
  financialTypeUuid: string | null;
  amount: string;
  description: string | null;
  /** Already pulled into an AP settlement — locked on the backend. */
  isIncluded: boolean;
  /** Accessories only: what it is worth, when the driver's cut is less. */
  accessorialValue: string | null;
  /** Accessories only: whether the broker is billed on top of the load rate. */
  addsToRate: boolean;
}

/**
 * The figure the driver actually gets.
 *
 * On an accessory, `amount` is what the accessorial is *worth* and
 * `driver_amount` is the driver's cut — the company can keep part of it. Charges
 * and pays have no such split. Switched on `kind` rather than sniffing
 * `driver_amount` for null: the API populates it only for accessories, and it
 * says plainly not to infer the kind from it.
 */
function driverFacingAmount(line: TripFinancialLine): string {
  if (line.kind !== "accessory") return line.amount;
  return line.driver_amount ?? line.amount;
}

function toEarningsLine(line: TripFinancialLine): EarningsLine {
  // `category` (a bare name string) became `financial_type` — the full object,
  // so an edit picker can pre-select by uuid. The name is already display-ready.
  const typeLabel = line.financial_type?.name?.trim() || null;
  return {
    financialTypeUuid: line.financial_type?.uuid ?? null,
    uuid: line.uuid,
    tab: line.kind as PaymentTab,
    driverUuid: line.driver.uuid,
    driverName: line.driver.name,
    typeLabel,
    amount: driverFacingAmount(line),
    description: line.description ?? null,
    isIncluded: line.is_included,
    accessorialValue:
      line.kind === "accessory" && line.driver_amount != null && line.driver_amount !== line.amount
        ? line.amount
        : null,
    addsToRate: line.adds_to_rate ?? false,
  };
}

interface EarningsRow {
  key: string;
  /** Who earns it — the table's first column. */
  driverName: string;
  /** Pay / Charge / Accessory — the Category column, the dialog's three tabs. */
  category: string;
  /** Financial-type name; the linehaul's is its rate working. */
  typeLabel: string | null;
  /** Small print under the type: "Manually set", "In settlement", "Billed to broker"… */
  subtitle: string | null;
  /** Formatted amount; deductions come pre-signed ("- $800.00"). */
  amount: string;
  negative?: boolean;
  note?: string | null;
  /** Present only on editable pay/charge lines — computed rows have no actions. */
  line?: EarningsLine;
  /** Linehaul rows only: whose base pay this is, for the recalculate slot. */
  linehaulDriverUuid?: string;
  /** Linehaul rows only: already attached to a payroll run (`is_included`). */
  linehaulIsIncluded?: boolean;
  /** Linehaul rows only: the row itself, so Recalculate opens on its figures. */
  linehaulEntry?: TripLinehaul;
}

/**
 * The frozen base pay for running the trip. Not editable as a line —
 * `ensure_trip_linehaul` re-freezes it on any crew / miles / load / status
 * change, so it and the eventual statement agree by construction. The one
 * sanctioned exception is a hand-set figure (BAC-353), which the refresh
 * honours and payroll pays; once `is_included`, only the settlement's own copy
 * may move.
 */
function linehaulRow(entry: TripLinehaul): EarningsRow {
  const breakdown = formatPayRateBreakdown({
    rateType: entry.rate_type,
    rateValue: entry.rate_value,
    cpmRates: entry.cpm_rates,
    loadedMiles: entry.loaded_miles,
    emptyMiles: entry.empty_miles,
    totalMiles: entry.total_miles,
    grossRate: entry.gross_rate,
  });

  return {
    key: entry.uuid,
    linehaulDriverUuid: entry.driver.uuid,
    linehaulIsIncluded: entry.is_included,
    linehaulEntry: entry,
    driverName: entry.driver.name,
    // The base pay for running the trip is a Pay like any other — Category
    // takes only the three kinds the Pay & charge dialog knows; "Linehaul" is
    // its Type. The working (rate × miles) goes in the small print; after a
    // correction it is the rate the person recorded rather than the
    // contract's, which is what "Manually set" beside it says.
    category: TAB_TITLES.pay,
    typeLabel: "Linehaul",
    subtitle:
      [
        breakdown,
        entry.is_overridden ? "Manually set" : null,
        entry.is_included ? "In settlement" : null,
      ]
        .filter(Boolean)
        .join(" · ") || null,
    amount: formatMoneyExact(Number(entry.driver_pay) || 0),
  };
}

function lineRow(line: EarningsLine): EarningsRow {
  const amount = Number(line.amount) || 0;
  const negative = line.tab === "charge";
  const subtitle =
    [
      // The company keeps the difference, so the worth is worth saying.
      line.accessorialValue ? `${formatMoneyExact(Number(line.accessorialValue))} value` : null,
      line.tab === "accessory" && line.addsToRate ? "Billed to broker" : null,
      // Payroll generation does NOT gather accessories — one raised here stays
      // pending until someone attaches it from the settlement, so say so rather
      // than letting it look filed.
      line.isIncluded
        ? "In settlement"
        : line.tab === "accessory"
          ? "Not on a settlement yet"
          : null,
    ]
      .filter(Boolean)
      .join(" · ") || null;
  return {
    key: line.uuid,
    driverName: line.driverName,
    category: TAB_TITLES[line.tab],
    typeLabel: line.typeLabel,
    subtitle,
    amount: negative ? `- ${formatMoneyExact(amount)}` : formatMoneyExact(amount),
    negative,
    note: line.description,
    // Accessories are editable here now: `/trips/{uuid}/accessory` carries the
    // same `trip:update` permission as charges and pays, so this page no longer
    // has to reach into `/accounting/ap` for them. Once included in a settlement
    // the row locks, same as the others.
    line,
  };
}

function EarningsTableRow({
  row,
  readOnly,
  onEdit,
  onDelete,
  linehaulActions,
}: {
  row: EarningsRow;
  readOnly: boolean;
  onEdit: (line: EarningsLine) => void;
  onDelete: (line: EarningsLine) => void;
  linehaulActions?: ReactNode;
}) {
  const editable = Boolean(row.line) && !row.line?.isIncluded && !readOnly;
  return (
    <TableRow className="border-line hover:bg-transparent">
      <TableCell className={gridTableBodyCellClass}>
        <span className="block truncate">{row.driverName}</span>
      </TableCell>
      <TableCell className={gridTableBodyCellClass}>{row.category}</TableCell>
      <TableCell className={cn(gridTableBodyCellClass, "h-auto py-2")}>
        <span className="block truncate">{row.typeLabel ?? "—"}</span>
        {row.subtitle ? (
          <span className="block truncate text-xs/4 font-medium text-label-tertiary">
            {row.subtitle}
          </span>
        ) : null}
      </TableCell>
      <TableCell className={gridTableBodyCellClass}>
        <span className="block truncate text-label-secondary" title={row.note ?? undefined}>
          {row.note ?? "—"}
        </span>
      </TableCell>
      <TableCell
        className={cn(
          gridTableBodyCellClass,
          "tabular-nums",
          row.negative ? "text-accent-red" : undefined,
        )}
      >
        {row.amount}
      </TableCell>
      <TableCell className={cn(gridTableBodyCellClass, "px-4")}>
        <div className="flex items-center gap-2">
          {/* Linehaul carries no editable trip line of its own — its actions are
              injected (today: Recalculate, which corrects the settlement's copy
              of the trip). The slot decides whether it renders at all. */}
          {row.linehaulDriverUuid && !readOnly ? linehaulActions : null}
          {editable ? (
            <>
              <GridRowIconButton label="Edit" onClick={() => onEdit(row.line!)}>
                <IconEdit02 />
              </GridRowIconButton>
              <GridRowIconButton label="Delete" destructive onClick={() => onDelete(row.line!)}>
                <IconTrash01 />
              </GridRowIconButton>
            </>
          ) : null}
        </div>
      </TableCell>
    </TableRow>
  );
}

export interface DriverEarningsPanelProps {
  load: Load;
  /** Trip whose earnings to show; defaults to the load's current trip. */
  trip?: LoadTrip | null;
  /**
   * Row-end actions for a linehaul row, composed at the app layer.
   *
   * The only correction that can reach a driver's share lives on the
   * settlement, i.e. in `features/accounting/ap`, which this feature may not
   * import — and must not call unprompted anyway: this page is a dispatcher's,
   * and they have no accounting permissions. So the action is handed in, and
   * renders nothing for anyone who cannot perform it.
   */
  linehaulActionsSlot?: (ctx: {
    tripUuid: string;
    driverUuid: string;
    /**
     * The linehaul is attached to a payroll run. Taken from the row's own
     * `is_included` rather than from `/trips/{uuid}/settlement`, which can come
     * back empty for a trip whose pay is demonstrably on a statement.
     */
    isIncluded: boolean;
  }) => ReactNode;
}

/**
 * Driver earnings panel (Figma 512:24003): what the drivers earn on this load,
 * with a Pay & charge dialog for bonuses/deductions. Everything reads from
 * `/trips/{uuid}/financials` — trips domain only, this page must not call
 * `/accounting/*` (dispatchers lack those permissions): `linehaul` is the
 * frozen per-driver base pay (read-only), Pay/Charge/Accessory rows are
 * editable trip lines on the trip-scoped endpoints (BAC-285).
 */
export function DriverEarningsPanel({
  load,
  trip = load.trip,
  linehaulActionsSlot,
}: DriverEarningsPanelProps) {
  const drivers = trip?.drivers ?? [];
  const tripUuid = trip?.uuid ?? null;

  const financialsQuery = useTripFinancialsQuery(tripUuid);
  /* Same query the Payroll card next door runs — React Query dedupes it. */
  const settlementQuery = useTripSettlementQuery(tripUuid);
  const saveMutation = useSaveTripLineMutation();
  const removeMutation = useRemoveTripLineMutation();

  /* The ONLY thing that closes this panel: the trip's payroll is finalized —
     every settlement line is settled (its statement snapshotted the money) or
     its run is paid out. A new pay/charge here would silently disagree with
     the statement. Trips closed by a split stay payable until then: their
     driver may differ from the current trip's and still needs corrections.
     `status` is unsettled|settled; paid lives on the RUN (`run_status`). */
  /* The trip-side correction is refused by the server on a cancelled trip
     (`409 linehaul_not_pending` — the pending row is retired with it), and this
     is the one condition of that rule the panel can read off what it already
     has. Hiding it here spares a menu that only ever fails; the rest of the
     ladder (has a load, driver on the crew) stays the server's to judge.
     A cancelled load's pay that is already on a run is a different matter — the
     settlement's own Recalculate still applies, so only this half goes. */
  const isTripCancelled = trip?.trip_status === TripStatus.cancelled || load.status === "cancelled";

  const settlements = settlementQuery.data ?? [];
  const isSettled =
    settlements.length > 0 &&
    settlements.every((entry) => entry.status === "settled" || entry.run_status === "paid");
  /* Pay/charge/accessory rows are trip lines — a trip write, not an
     accounting one (see the panel comment above). */
  const canEditLines = useCan(PERMISSIONS.TRIP_UPDATE);
  const isReadOnly = isSettled || !canEditLines;

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingLine, setEditingLine] = useState<EarningsLine | null>(null);
  const [deletingLine, setDeletingLine] = useState<EarningsLine | null>(null);

  // Base per-driver trip pay. Now carries the method + inputs behind the figure,
  // so each entry renders as a row showing its working rather than vanishing
  // into the headline total.
  const linehaul = financialsQuery.data?.linehaul ?? [];

  const lines: EarningsLine[] = [
    ...(financialsQuery.data?.pay_lines ?? []),
    ...(financialsQuery.data?.charge_lines ?? []),
    ...(financialsQuery.data?.accessory_lines ?? []),
  ].map(toEarningsLine);

  const rows = [...linehaul.map(linehaulRow), ...lines.map(lineRow)];

  const linehaulTotal = linehaul.reduce((sum, entry) => sum + (Number(entry.driver_pay) || 0), 0);
  const total =
    linehaulTotal +
    lines.reduce((sum, line) => {
      const amount = Number(line.amount) || 0;
      return line.tab === "charge" ? sum - amount : sum + amount;
    }, 0);

  const openCreate = () => {
    setEditingLine(null);
    setDialogOpen(true);
  };

  const openEdit = (line: EarningsLine) => {
    setEditingLine(line);
    setDialogOpen(true);
  };

  const handleSubmit = (tab: PaymentTab, values: PaymentFormValues) => {
    if (!tripUuid) return;
    saveMutation.mutate(
      { tripUuid, kind: tab, lineUuid: editingLine?.uuid, values },
      { onSuccess: () => setDialogOpen(false) },
    );
  };

  const confirmDelete = () => {
    if (!deletingLine || !tripUuid || removeMutation.isPending) return;

    removeMutation.mutate(
      { tripUuid, kind: deletingLine.tab, lineUuid: deletingLine.uuid },
      { onSettled: () => setDeletingLine(null) },
    );
  };

  const hasRows = linehaul.length > 0 || lines.length > 0;
  const totalLabel = hasRows
    ? total < 0
      ? `- ${formatMoneyExact(-total)}`
      : formatMoneyExact(total)
    : "—";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg/6 font-semibold text-label">Driver earnings</h2>
        {/* Figma 4591:63926 — the add action is a bordered button in the card's
            head, in the link colour. It opens the Pay & charge dialog. */}
        {!isReadOnly ? (
          <button
            type="button"
            onClick={openCreate}
            disabled={drivers.length === 0 || !tripUuid}
            className="flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-4 text-sm/5 font-medium text-primary hover:bg-surface-secondary disabled:cursor-default disabled:opacity-60"
          >
            <IconPlus className="size-4" aria-hidden="true" />
            Pay &amp; charge
          </button>
        ) : null}
      </div>

      {/* The shared child-record grid (Figma 4591:63929): Driver, Category,
          Type, Amount, Note, Actions. The trip's total sits in a footer row.
          No Quantity column — a trip line carries one amount, not a rate times
          a count. */}
      <GridTable minWidth="min-w-[900px]">
        <TableHeader className="bg-surface-secondary">
          <TableRow className="border-line hover:bg-transparent">
            <TableHead className={cn(gridTableHeadCellClass, "w-[200px]")}>Driver</TableHead>
            <TableHead className={cn(gridTableHeadCellClass, "w-[140px]")}>Category</TableHead>
            <TableHead className={gridTableHeadCellClass}>Type</TableHead>
            <TableHead className={cn(gridTableHeadCellClass, "w-[220px]")}>Note</TableHead>
            <TableHead className={cn(gridTableHeadCellClass, "w-[140px]")}>Amount</TableHead>
            {/* Two 30px round buttons, 8px apart, inside the 16px cell insets. */}
            <TableHead className={cn(gridTableHeadCellClass, "w-[100px]")}>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {financialsQuery.isLoading ? (
            Array.from({ length: 2 }, (_, index) => (
              <TableRow key={index} className="border-line hover:bg-transparent">
                <TableCell colSpan={6} className="h-10 px-4 py-0">
                  <Skeleton className="h-3 w-2/3 rounded-sm" />
                </TableCell>
              </TableRow>
            ))
          ) : rows.length === 0 ? (
            <TableRow className="border-line hover:bg-transparent">
              <TableCell
                colSpan={6}
                className="h-10 px-4 py-0 text-center text-sm/5 text-label-secondary"
              >
                No earnings on this trip yet.
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row) => (
              <EarningsTableRow
                key={row.key}
                row={row}
                readOnly={isReadOnly}
                onEdit={openEdit}
                onDelete={setDeletingLine}
                linehaulActions={
                  row.linehaulDriverUuid && tripUuid ? (
                    row.linehaulIsIncluded ? (
                      // On a payroll run the money lives on the settlement's copy of
                      // the trip, and only AP may move it — hence the injected slot.
                      linehaulActionsSlot?.({
                        tripUuid,
                        driverUuid: row.linehaulDriverUuid,
                        isIncluded: true,
                      })
                    ) : // Before that it is still this trip's own row, so the same
                    // correction happens here (BAC-353). The two never show together,
                    // and neither shows on a cancelled trip, whose row is retired.
                    row.linehaulEntry && !isTripCancelled ? (
                      <TripLinehaulRecalculateAction
                        tripUuid={tripUuid}
                        entry={row.linehaulEntry}
                        title={`${row.driverName} · Linehaul`}
                      />
                    ) : null
                  ) : null
                }
              />
            ))
          )}
          {/* Totals row: the trip's driver earnings, deductions netted. */}
          <TableRow className="border-line bg-surface-secondary hover:bg-transparent">
            <TableCell colSpan={4} className={cn(gridTableBodyCellClass, "text-label-secondary")}>
              Total
            </TableCell>
            <TableCell
              className={cn(
                gridTableBodyCellClass,
                "font-semibold tabular-nums",
                total < 0 && hasRows ? "text-accent-red" : undefined,
              )}
            >
              {totalLabel}
            </TableCell>
            <TableCell className={gridTableBodyCellClass} />
          </TableRow>
        </TableBody>
      </GridTable>

      <PaymentDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        drivers={drivers}
        initial={
          editingLine
            ? {
                tab: editingLine.tab,
                values: {
                  driver_uuid: editingLine.driverUuid,
                  financial_type_uuid: editingLine.financialTypeUuid ?? "",
                  // `amount` is the accessorial's worth; the row shows the
                  // driver's cut, so put each back where the form expects it.
                  amount: editingLine.accessorialValue ?? editingLine.amount,
                  driver_amount: editingLine.tab === "accessory" ? editingLine.amount : undefined,
                  adds_to_rate:
                    editingLine.tab === "accessory" ? editingLine.addsToRate : undefined,
                  note: editingLine.description ?? "",
                },
              }
            : null
        }
        isPending={saveMutation.isPending}
        onSubmit={handleSubmit}
      />

      <ConfirmDialog
        open={deletingLine !== null}
        onOpenChange={(open) => (!open ? setDeletingLine(null) : undefined)}
        title={deletingLine ? `Remove ${TAB_TITLES[deletingLine.tab].toLowerCase()}?` : ""}
        description={
          deletingLine
            ? `“${deletingLine.typeLabel ?? TAB_TITLES[deletingLine.tab]}” will stop counting toward the driver's earnings.`
            : ""
        }
        confirmLabel="Remove"
        variant="default"
        onConfirm={() => {
          confirmDelete();
          setDeletingLine(null);
        }}
      />
    </div>
  );
}
