"use client";

import type { ReactNode } from "react";

import { MAP_STATUS_CONFIG } from "@/shared/config/map-status";
import { cn } from "@/shared/lib/cn";
import { formatRelativeDayTime } from "@/shared/lib/format-relative-day-time";
import { FormDrawer, InfoGrid, OutlineStatusBadge, ScopedLink } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { useFuelEconomyFills } from "../hooks/use-fuel-economy-query";
import {
  LOW_DEF_PCT,
  LOW_FUEL_PCT,
  PERIOD_LABEL,
  RANGE_BASIS_LABEL,
  fillAmount,
  fillPlace,
  figureDetail,
  formatLevel,
  formatMoney,
  formatRange,
  isLowDef,
  isLowFuel,
  isShortRange,
  isStaleReading,
  formatGapPct,
  formatMpg,
  formatWhole,
  gapBreakdown,
  gapVerdict,
  isLowMpg,
  isOverGap,
  loadLabel,
  loadRoute,
  lowMpgReason,
  normComparison,
  truckDescription,
  type FuelEconomyPeriod,
  type FuelEconomyRow,
  type GapBreakdown,
} from "../model/fuel-economy";

export type FuelEconomyDetailDrawerProps = {
  /** The truck whose figures are shown; `null` closes the drawer. */
  row: FuelEconomyRow | null;
  period: FuelEconomyPeriod;
  onClose: () => void;
  truckHref: (uuid: string) => string;
  driverHref: (uuid: string) => string;
  trailerHref: (uuid: string) => string;
  loadHref: (uuid: string) => string;
};

const linkClass =
  "text-label hover:text-primary hover:underline [text-underline-position:from-font]";

/** A part of the drawer, headed by the question it answers. */
function Part({ question, children }: { question: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="text-base/6 font-semibold text-label">{question}</h3>
      {children}
    </section>
  );
}

/** Where the board's own figure comes from, as a sentence. */
const SOURCE_SENTENCE: Record<string, string> = {
  eld: "Measured by the truck’s ELD",
  fuel_cards: "Worked out from fuel-card fills",
  manual: "Entered by hand on the truck",
};

/**
 * One way the MPG is measured, as a line of the table: what it is, its
 * figure, what the figure was worked out from. The line the board takes its
 * figure from says so in words.
 */
function MeasureRow({
  name,
  how,
  mpg,
  basis,
  shown,
}: {
  name: string;
  how: string;
  mpg: number | null | undefined;
  basis: string;
  shown: boolean;
}) {
  const value = formatMpg(mpg);
  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-0.5 px-3 py-2.5 sm:grid-cols-[minmax(0,1.2fr)_72px_minmax(0,1.4fr)]">
      <span className="flex min-w-0 flex-col">
        <span className="text-sm/5 font-medium text-label">{name}</span>
        <span className="text-xs/4 text-label-tertiary">{how}</span>
      </span>
      <span
        className={cn(
          "text-right text-lg/6 font-semibold tabular-nums sm:text-left",
          value ? "text-label" : "text-label-tertiary",
        )}
      >
        {value ?? "—"}
      </span>
      <span className="col-span-2 flex min-w-0 flex-col sm:col-span-1">
        <span className="text-sm/5 text-label-secondary">{basis}</span>
        {shown ? (
          <span className="text-xs/4 font-medium text-primary">
            This is the figure the board shows
          </span>
        ) : null}
      </span>
    </li>
  );
}

/** One line of the fuel sum. */
function SumLine({
  label,
  value,
  total = false,
  alert = false,
}: {
  label: string;
  value: string;
  /** The result line: ruled off above, heavier. */
  total?: boolean;
  alert?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-4",
        total ? "border-t border-line pt-2.5" : null,
      )}
    >
      <dt className={cn("text-sm/5", total ? "font-medium text-label" : "text-label-secondary")}>
        {label}
      </dt>
      <dd
        className={cn(
          "text-sm/5 tabular-nums",
          total ? "font-semibold" : "font-medium",
          alert ? "text-accent-red" : "text-label",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

/**
 * The comparison as the sum it is: the miles the fills cover, the fuel the
 * engine needed for them, the fuel bought — and the difference. One bar shows
 * the bought fuel split into what was burned and what was not.
 */
function FuelCheck({ gap }: { gap: GapBreakdown }) {
  const verdict = gapVerdict(gap);
  const over = isOverGap(gap.gapPct);
  const burnedShare =
    verdict.kind === "missing" && gap.boughtGallons > 0
      ? Math.min(1, gap.neededGallons / gap.boughtGallons)
      : 1;

  return (
    <div
      className={cn(
        "flex flex-col gap-4 rounded-2xl border border-line p-4",
        over ? "bg-accent-red/10" : "bg-surface-secondary",
      )}
    >
      <div className="flex flex-col gap-1">
        <p className={cn("text-base/6 font-semibold", over ? "text-accent-red" : "text-label")}>
          {verdict.headline}
        </p>
        <p className="max-w-[68ch] text-sm/5 text-label-secondary">{verdict.advice}</p>
      </div>

      <div
        className="flex h-2.5 overflow-hidden rounded-full bg-surface-tertiary"
        role="img"
        aria-label={`${Math.round(burnedShare * 100)}% of the fuel bought was burned by the engine`}
      >
        <div className="h-full bg-primary" style={{ width: `${burnedShare * 100}%` }} />
        {verdict.kind === "missing" ? (
          <div
            className={cn("h-full flex-1", over ? "bg-accent-red" : "bg-label-tertiary")}
            aria-hidden
          />
        ) : null}
      </div>

      <dl className="flex flex-col gap-2">
        <SumLine label="Miles driven between the fills" value={`${formatWhole(gap.miles)} mi`} />
        <SumLine
          label="Fuel the engine needed for them, by the ELD"
          value={`${formatWhole(gap.neededGallons)} gal`}
        />
        <SumLine label="Fuel bought on the cards" value={`${formatWhole(gap.boughtGallons)} gal`} />
        <SumLine
          total
          alert={over}
          label={
            verdict.kind === "short" ? "Burned beyond what was bought" : "Bought but not burned"
          }
          value={`${formatWhole(Math.abs(gap.unaccountedGallons))} gal (${formatGapPct(Math.abs(gap.gapPct))})`}
        />
      </dl>
    </div>
  );
}

/**
 * The fills the fuel-card figure was worked out from, newest first — so a gap
 * can be traced to the receipts. The first fill only starts the odometer
 * count; its gallons were burned before the period.
 */
function Fills({ uuids }: { uuids: readonly string[] }) {
  const { data: fills, isLoading, isError } = useFuelEconomyFills(uuids);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2 rounded-2xl border border-line p-3" aria-hidden>
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-4 w-3/5" />
      </div>
    );
  }
  // The list is an extra under the sum: without it (no `fuel_transaction:read`,
  // a failed read — already reported by the interceptor) the sum still stands.
  if (isError || !fills || fills.length === 0) return null;

  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm/5 font-medium text-label-secondary">
        The {fills.length} {fills.length === 1 ? "fill" : "fills"} this is worked out from
      </p>
      <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line">
        {fills.map((fill) => (
          <li key={fill.uuid} className="flex items-baseline justify-between gap-4 px-3 py-2">
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm/5 font-medium text-label">
                {fill.at ? formatRelativeDayTime(fill.at) : "No date"}
              </span>
              <span className="truncate text-xs/4 text-label-tertiary">
                {[
                  fill.place,
                  typeof fill.odometer === "number"
                    ? `odometer ${formatWhole(fill.odometer)}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </span>
            </span>
            <span className="flex shrink-0 flex-col items-end">
              <span className="text-sm/5 font-medium text-label tabular-nums">
                {typeof fill.gallons === "number" ? `${formatWhole(fill.gallons)} gal` : "—"}
              </span>
              <span className="text-xs/4 text-label-tertiary tabular-nums">
                {formatMoney(fill.amount) ?? ""}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One figure of the tank part: a level or the range, with what it means under it. */
function TankFigure({
  label,
  value,
  note,
  alert,
}: {
  label: string;
  value: string | null;
  note: string;
  alert: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5 px-3 py-2.5">
      <span className="text-sm/5 text-label-secondary">{label}</span>
      <span
        className={cn(
          "text-2xl/7 font-semibold tabular-nums",
          value ? (alert ? "text-accent-red" : "text-label") : "text-label-tertiary",
        )}
      >
        {value ?? "—"}
      </span>
      <span className="text-xs/4 text-label-tertiary">{note}</span>
    </div>
  );
}

/**
 * What is in the tank: the fuel level, how far it gets the truck, the DEF
 * level — and when that was read, said plainly when the reading is old.
 */
function Tank({ row }: { row: FuelEconomyRow }) {
  const fuel = formatLevel(row.fuel_percentage);
  const def = formatLevel(row.def_percentage);
  const range = formatRange(row.range_miles);
  const stale = isStaleReading(row.levels_measured_at);
  const fill = row.last_fill;

  if (!fuel && !def && !fill) {
    return (
      <p className="rounded-2xl border border-line bg-surface-secondary p-4 text-sm/5 text-label-secondary">
        The truck’s device does not report a tank level, and there is no fill on its cards yet.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex divide-x divide-line rounded-2xl border border-line">
        <TankFigure
          label="Fuel"
          value={fuel}
          alert={isLowFuel(row.fuel_percentage)}
          note={
            !fuel
              ? "Not reported"
              : typeof row.fuel_gallons === "number"
                ? `${formatWhole(row.fuel_gallons)} of ${formatWhole(row.fuel_tank_capacity ?? 0)} gal`
                : isLowFuel(row.fuel_percentage)
                  ? `Low: ${LOW_FUEL_PCT}% or under`
                  : "of the tank"
          }
        />
        <TankFigure
          label="Range"
          value={range}
          alert={isShortRange(row.range_miles)}
          note={
            range
              ? (RANGE_BASIS_LABEL[row.range_basis ?? ""] ?? "an estimate")
              : fuel
                ? "Set the tank size on the truck to get it"
                : "Needs a fuel level"
          }
        />
        <TankFigure
          label="DEF"
          value={def}
          alert={isLowDef(row.def_percentage)}
          note={
            !def
              ? "Not reported by this device"
              : isLowDef(row.def_percentage)
                ? `Low: ${LOW_DEF_PCT}% or under`
                : "of the DEF tank"
          }
        />
      </div>
      {row.levels_measured_at ? (
        <p className={cn("text-xs/4.5", stale ? "text-accent-orange" : "text-label-tertiary")}>
          {stale
            ? `Read ${formatRelativeDayTime(row.levels_measured_at)} — the truck has not reported since, so this may no longer be what is in the tank.`
            : `Read ${formatRelativeDayTime(row.levels_measured_at)}.`}
        </p>
      ) : null}
      {fill ? (
        <p className="text-sm/5 text-label-secondary">
          Last fill:{" "}
          {[
            fill.at ? formatRelativeDayTime(fill.at) : null,
            fillPlace(fill),
            fillAmount(fill),
            formatMoney(fill.amount),
          ]
            .filter(Boolean)
            .join(", ")}
          .
        </p>
      ) : null}
    </div>
  );
}

/**
 * A truck's fuel economy, explained (the board keeps one figure per truck; a
 * row opens this). Four questions, top to bottom: how many miles a gallon and
 * how that was measured; whether the truck burned the fuel bought on its cards
 * — the sum, line by line, and the fills behind it; what is in the tank; where
 * the truck is now. All of it is the row the board already has; only the list
 * of fills is asked for, and only for a truck that has some.
 */
export function FuelEconomyDetailDrawer({
  row,
  period,
  onClose,
  truckHref,
  driverHref,
  trailerHref,
  loadHref,
}: FuelEconomyDetailDrawerProps) {
  if (!row) return null;

  const status = MAP_STATUS_CONFIG[row.status];
  const mpg = formatMpg(row.mpg);
  const low = isLowMpg(row.mpg, row.norm_mpg);
  const comparison = normComparison(row.mpg, row.norm_mpg);
  const gap = gapBreakdown(row);
  const load = row.current_load;
  const cards = row.fuel_cards ?? [];
  const description = truckDescription(row);
  const periodWords = PERIOD_LABEL[period].toLowerCase();

  return (
    <FormDrawer
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={[row.truck_number, description].filter(Boolean).join(" · ")}
      titleAddon={
        status ? <OutlineStatusBadge label={status.label} className={status.textClass} /> : null
      }
      size="md"
      footer={
        <ScopedLink
          href={truckHref(row.uuid)}
          className="inline-flex h-9 items-center rounded-[10px] border border-line px-3 text-sm font-medium text-label hover:bg-surface-secondary"
        >
          Open truck page
        </ScopedLink>
      }
    >
      <div className="flex flex-col gap-6">
        <Part question={`How many miles does it get per gallon? (${periodWords})`}>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span
              className={cn(
                "text-5xl/none font-semibold tracking-tight tabular-nums",
                mpg ? (low ? "text-accent-red" : "text-label") : "text-label-tertiary",
              )}
            >
              {mpg ?? "—"}
            </span>
            <span className="text-base/6 font-medium text-label-secondary">
              {mpg ? "miles per gallon" : "No fuel data for this period"}
            </span>
          </div>
          {mpg ? (
            <p className={cn("text-sm/5", low ? "text-accent-red" : "text-label-secondary")}>
              {comparison
                ? `${comparison} MPG set for the company.`
                : low
                  ? `${lowMpgReason(row.norm_mpg)}.`
                  : "The company has no MPG norm set, so there is nothing to compare it with."}
            </p>
          ) : null}

          <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line">
            <MeasureRow
              name="ELD"
              how="What the engine itself reports"
              mpg={row.eld?.mpg}
              basis={figureDetail(row.eld) ?? "Nothing reported for this period"}
              shown={row.mpg_source === "eld"}
            />
            <MeasureRow
              name="Fuel cards"
              how="Odometer miles between fills ÷ gallons bought"
              mpg={row.fuel_cards_mpg?.mpg}
              basis={
                (row.fuel_cards_mpg?.mpg ? figureDetail(row.fuel_cards_mpg) : null) ??
                "Needs two diesel fills with an odometer reading"
              }
              shown={row.mpg_source === "fuel_cards"}
            />
            <MeasureRow
              name="Entered by hand"
              how="A fallback typed on the truck’s page"
              mpg={row.manual_mpg}
              basis={row.manual_mpg ? "From the truck’s settings" : "Not set"}
              shown={row.mpg_source === "manual"}
            />
          </ul>
          <p className="text-xs/4.5 text-label-tertiary">
            {mpg
              ? `${SOURCE_SENTENCE[row.mpg_source ?? ""] ?? "Measured"}. The board takes the first of the three that has a figure, top to bottom.`
              : "The board takes the first of the three that has a figure, top to bottom."}
          </p>
        </Part>

        <Part question="Did it burn the fuel that was bought on its cards?">
          {gap ? (
            <>
              <FuelCheck gap={gap} />
              <Fills uuids={row.fuel_cards_mpg?.fill_uuids ?? []} />
            </>
          ) : (
            <p className="rounded-2xl border border-line bg-surface-secondary p-4 text-sm/5 text-label-secondary">
              Can’t tell yet. The check compares the ELD with the fuel cards, and this truck does
              not have both figures for the period.
            </p>
          )}
        </Part>

        <Part question="What is in the tank?">
          <Tank row={row} />
        </Part>

        <Part question="Where is it now?">
          <InfoGrid
            items={[
              {
                label: "Driver",
                value: row.driver ? (
                  <ScopedLink href={driverHref(row.driver.uuid)} className={linkClass}>
                    {row.driver.full_name}
                  </ScopedLink>
                ) : null,
              },
              { label: "Co-driver", value: row.co_driver?.full_name },
              {
                label: "Trailer",
                value: row.trailer ? (
                  <ScopedLink href={trailerHref(row.trailer.uuid)} className={linkClass}>
                    {row.trailer.trailer_number}
                  </ScopedLink>
                ) : null,
              },
              {
                label: "Current load",
                value: load ? (
                  <ScopedLink href={loadHref(load.uuid)} className={linkClass}>
                    {[loadLabel(load) ?? "Load", loadRoute(load)].filter(Boolean).join(", ")}
                  </ScopedLink>
                ) : null,
              },
              {
                label: "Location",
                span: "full",
                value:
                  row.location?.address || row.location?.last_update
                    ? [
                        row.location.address ?? "Position without an address",
                        row.location.last_update
                          ? `as of ${formatRelativeDayTime(row.location.last_update)}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(", ")
                    : null,
              },
              {
                label: "Fuel cards",
                span: "full",
                value:
                  cards.length > 0
                    ? cards
                        .map((card) =>
                          [
                            card.nickname?.trim() || (card.last4 ? `•••• ${card.last4}` : "Card"),
                            card.assigned_to === "driver" ? "on the driver" : "on the truck",
                          ].join(" "),
                        )
                        .join("; ")
                    : null,
              },
            ]}
          />
        </Part>
      </div>
    </FormDrawer>
  );
}
