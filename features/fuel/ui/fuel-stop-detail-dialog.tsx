"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { Button } from "@/shared/ui/components/button";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/shared/ui/components/chart";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { VehicleMapSurface } from "@/shared/ui/vehicle-map-surface";
import { IconFuel } from "@/shared/ui/icons";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { CompanyBadge, useShowCompanyColumn } from "@/shared/ui";

import { useFuelStopQuery, useFuelStopPriceHistoryQuery } from "../hooks";
import { chainLabel, formatPrice, formatUpdatedAt } from "../lib/formatters";
import {
  buildDailyPriceBars,
  currentPriceMonth,
  formatMonthLabel,
  isAtOrAfterMonth,
  shiftMonth,
  type PriceHistoryBar,
} from "../lib/price-history";

export interface FuelStopDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stopUuid: string | null;
  /** Hands off to the edit form dialog (RBAC-gated by the caller's render). */
  onEditStop?: (uuid: string) => void;
}

/** Label-over-value cell of the read-only info grid (Figma 3541:62259). */
function InfoCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col justify-center gap-0.5 p-3 text-left">
      <span className="text-sm/5 text-label-tertiary">{label}</span>
      <span className="w-full truncate text-sm/6 font-medium text-label">{value || "--"}</span>
    </div>
  );
}

/** The blue fuel pin at the stop's coordinates (Figma 3541:62176). */
function FuelPinMarker() {
  return (
    <span className="relative flex h-12 w-12 items-center justify-center text-primary">
      <span className="absolute inset-0 rounded-full bg-current opacity-20" />
      <span className="relative flex size-8 items-center justify-center rounded-full bg-current shadow-md">
        <IconFuel className="size-4 text-white" aria-hidden="true" />
      </span>
    </span>
  );
}

const chartConfig = {
  cpg: { label: "Price (CPG)" },
} satisfies ChartConfig;

function PriceTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload?: PriceHistoryBar }[];
}) {
  const bar = payload?.[0]?.payload;
  if (!active || !bar) return null;
  return (
    <div className="grid gap-0.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-xl">
      <span className="font-medium text-label">{`$${bar.cpg.toFixed(2)}/gal`}</span>
      <span className="text-label-tertiary">{formatUpdatedAt(bar.recordedAt)}</span>
    </div>
  );
}

/**
 * Read-only detail of one catalog fuel stop (Figma 3536:60691): the info grid,
 * the stop pinned on a map, and the month-by-month price history from
 * `/fuel/stops/{uuid}/fuel_prices` (Statistics Fuel). Editing stays in the
 * existing form dialog — the footer's Edit button hands off to it.
 */
export function FuelStopDetailDialog({
  open,
  onOpenChange,
  stopUuid,
  onEditStop,
}: FuelStopDetailDialogProps) {
  const canEdit = useCan(PERMISSIONS.FUEL_STOP_UPDATE);
  // Stops are per company: under several selected companies the title names the stop's.
  const showCompany = useShowCompanyColumn();
  const [month, setMonth] = useState(currentPriceMonth);

  const stopQuery = useFuelStopQuery(open ? stopUuid : null);
  const historyQuery = useFuelStopPriceHistoryQuery(open ? stopUuid : null, month);

  const stop = stopQuery.data ?? null;
  const bars = buildDailyPriceBars(historyQuery.data?.items ?? []);
  const atCurrentMonth = isAtOrAfterMonth(month, currentPriceMonth());

  const handleOpenChange = (value: boolean) => {
    if (value) setMonth(currentPriceMonth());
    onOpenChange(value);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-[880px]"
      >
        {/* 54px title bar — red text "Close" instead of the default X (mock). */}
        <div className="flex shrink-0 items-center justify-between border-b border-line px-4 py-[11px]">
          <span className="flex min-w-0 items-center gap-3">
            <DialogTitle className="text-xl/8 font-medium text-label">Fuel Stop</DialogTitle>
            {showCompany && stop?.company ? <CompanyBadge company={stop.company} /> : null}
          </span>
          <DialogDescription className="sr-only">
            Fuel stop details, location map and price history.
          </DialogDescription>
          <DialogClose className="text-sm font-medium text-destructive hover:opacity-80">
            Close
          </DialogClose>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4">
          {/* Info grid: 2 rows × 4 label-over-value cells */}
          {stopQuery.isLoading ? (
            <Skeleton className="h-[139px] w-full rounded-2xl" />
          ) : (
            <div className="shrink-0 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface-card">
              <div className="grid grid-cols-4 divide-x divide-line">
                <InfoCell label="Station name" value={stop?.station_name ?? ""} />
                <InfoCell label="Chain" value={stop?.chain ? chainLabel(stop.chain) : ""} />
                <InfoCell label="Address" value={stop?.street_address ?? ""} />
                <InfoCell label="City" value={stop?.city ?? ""} />
              </div>
              <div className="grid grid-cols-4 divide-x divide-line">
                <InfoCell label="State" value={stop?.state ?? ""} />
                <InfoCell label="ZIP" value={stop?.zip ?? ""} />
                <InfoCell label="Price (CPG)" value={formatPrice(stop?.current_price)} />
                <InfoCell
                  label="Price Updated"
                  value={stop?.price_updated_at ? formatUpdatedAt(stop.price_updated_at) : ""}
                />
              </div>
            </div>
          )}

          {/* The stop on a map — dashed fallback when it has no coordinates yet */}
          <VehicleMapSurface
            latitude={stop?.lat ?? null}
            longitude={stop?.lng ?? null}
            zoom={12}
            marker={<FuelPinMarker />}
            className="h-[300px] w-full shrink-0 overflow-hidden rounded-2xl"
          />

          {/* Statistics Fuel — one bar per day, latest observation of the day */}
          <div className="mt-1 flex shrink-0 items-center justify-between gap-2">
            <h3 className="text-lg font-semibold text-label">Statistics Fuel</h3>
            <div className="flex h-9 items-center gap-1 rounded-[10px] bg-surface-card px-1">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setMonth((m) => shiftMonth(m, -1))}
                className="flex size-7 items-center justify-center rounded-md text-label-secondary hover:bg-surface hover:text-label"
              >
                <ChevronLeft className="size-4" />
              </button>
              <span className="min-w-[76px] text-center text-sm text-label">
                {formatMonthLabel(month)}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setMonth((m) => shiftMonth(m, 1))}
                disabled={atCurrentMonth}
                className="flex size-7 items-center justify-center rounded-md text-label-secondary hover:bg-surface hover:text-label disabled:pointer-events-none disabled:opacity-40"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
          <div className="shrink-0 rounded-2xl border border-line p-3">
            {historyQuery.isLoading ? (
              <Skeleton className="h-[200px] w-full" />
            ) : bars.length === 0 ? (
              <div className="flex h-[200px] items-center justify-center text-sm text-label-secondary">
                No price observations in {formatMonthLabel(month)}.
              </div>
            ) : (
              <ChartContainer config={chartConfig} className="h-[200px] w-full aspect-auto">
                <BarChart data={bars} margin={{ left: 0, right: 8 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    minTickGap={16}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    width={44}
                    tickFormatter={(value: number) => `$${value}`}
                  />
                  {/* defaultIndex: the freshest bar opens pre-highlighted with
                      its tooltip until the user hovers another one. */}
                  <ChartTooltip
                    cursor={false}
                    defaultIndex={bars.length - 1}
                    content={<PriceTooltip />}
                  />
                  {/* Resting bars are the mock's pale gray; hover paints the
                      active bar brand-blue and raises the tooltip. */}
                  <Bar
                    dataKey="cpg"
                    fill="var(--color-surface-card)"
                    activeBar={{ fill: "var(--chart-1)" }}
                    radius={[8, 8, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </div>
        </div>

        {/* Footer — editing hands off to the existing form dialog */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line px-4 py-4">
          <Button
            type="button"
            variant="outline"
            className="w-[100px]"
            onClick={() => handleOpenChange(false)}
          >
            Close
          </Button>
          {canEdit && onEditStop && stopUuid ? (
            <Button type="button" className="w-[100px]" onClick={() => onEditStop(stopUuid)}>
              Edit
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
