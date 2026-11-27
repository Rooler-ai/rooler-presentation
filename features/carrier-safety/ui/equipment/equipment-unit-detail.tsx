"use client";

import type { ReactNode } from "react";

import type {
  CarrierCrash,
  CarrierUnit,
  DecodedVehicle,
  UnitInspection,
  UnitPlate,
} from "@/shared/api/generated/models";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { IconAlertTriangle } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { useCarrierEquipmentUnitQuery } from "../../hooks";
import {
  dash,
  DASH,
  formatAgeMonths,
  formatCityState,
  formatCount,
  formatDate,
  splitBySmsWindow,
} from "../../lib";
import { FmcsaErrorState, HistoricalSection, SectionSkeleton } from "../common";
import { formatPlate, inspectionLevel, inspectionResult } from "./equipment-format";

export interface EquipmentUnitDetailProps {
  dotNumber: string;
  /** The row from the list — shown at once; the detail request adds the full history. */
  unit: CarrierUnit;
  /** True while the card is expanded — the detail request runs only then. */
  open: boolean;
}

/**
 * One vehicle (§9 `/equipment/{vin}`): its decode, every plate, the full
 * inspection history under this carrier, crashes with this VIN and how often
 * it was inspected under other USDOT numbers. A row keyed by plate (no VIN)
 * has no detail endpoint, so it shows what the list carried.
 */
export function EquipmentUnitDetail({ dotNumber, unit, open }: EquipmentUnitDetailProps) {
  const vin = unit.vin?.trim() || null;
  const query = useCarrierEquipmentUnitQuery(dotNumber, vin, { enabled: open && vin !== null });
  const detail = query.data;
  const shown = detail?.unit ?? unit;
  const loadingDetail = vin !== null && detail === undefined && !query.isError;

  return (
    <div className="flex flex-col gap-4 border-t border-line bg-surface-secondary px-4 py-4">
      <DecodeGrid unit={shown} />

      {detail && (detail.inspections_under_other_carriers ?? 0) > 0 ? (
        <p className="flex items-center gap-2 text-sm text-label-secondary">
          <IconAlertTriangle className="size-4 shrink-0 text-accent-orange" aria-hidden />
          Also inspected {formatCount(detail.inspections_under_other_carriers)} time
          {detail.inspections_under_other_carriers === 1 ? "" : "s"} under other USDOT numbers.
        </p>
      ) : null}

      {query.isError && detail === undefined ? (
        <FmcsaErrorState error={query.error} onRetry={() => void query.refetch()} compact />
      ) : null}

      <PlatesTable plates={shown.plates ?? []} />

      <DetailBlock
        title={
          detail
            ? "Inspection history"
            : `Inspection history — newest ${formatCount((unit.inspections ?? []).length)} of ${formatCount(unit.times_inspected)}`
        }
      >
        {loadingDetail && (unit.inspections ?? []).length === 0 ? (
          <SectionSkeleton rows={3} />
        ) : (
          <InspectionHistory inspections={shown.inspections ?? []} />
        )}
      </DetailBlock>

      {loadingDetail ? (
        <SectionSkeleton rows={1} />
      ) : detail ? (
        <CrashesBlock crashes={detail.crashes ?? []} />
      ) : null}
    </div>
  );
}

function DetailBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h4 className="text-xs font-medium tracking-wide text-label-tertiary uppercase">{title}</h4>
      {children}
    </section>
  );
}

function decodeFields(
  decoded: DecodedVehicle,
  unit: CarrierUnit,
): { label: string; value: string }[] {
  const fields = [
    { label: "Make", value: dash(decoded.make) },
    { label: "Model", value: dash(decoded.model) },
    { label: "Year", value: decoded.model_year ? String(decoded.model_year) : DASH },
    { label: "Body class", value: dash(decoded.body_class) },
    { label: "Vehicle type", value: dash(decoded.vehicle_type) },
    { label: "GVWR class", value: dash(decoded.gvwr_class) },
  ];
  if (unit.category === "trailer") {
    fields.push(
      { label: "Trailer type", value: dash(decoded.trailer_type) },
      { label: "Trailer body", value: dash(decoded.trailer_body_type) },
      {
        label: "Length",
        value: decoded.trailer_length_ft ? `${decoded.trailer_length_ft} ft` : DASH,
      },
      { label: "Axles", value: dash(decoded.axles) },
    );
  } else {
    const engine = decoded.engine;
    const hp =
      engine?.hp && engine.hp_to && engine.hp_to !== engine.hp
        ? `${engine.hp}–${engine.hp_to} hp`
        : engine?.hp
          ? `${engine.hp} hp`
          : null;
    const engineText = [engine?.manufacturer, engine?.model, hp].filter(Boolean).join(" · ");
    fields.push(
      { label: "Fuel", value: dash(decoded.fuel_type) },
      { label: "Engine", value: engineText || DASH },
      { label: "Drive", value: dash(decoded.drive_type) },
      { label: "Cab", value: dash(decoded.cab_type) },
      { label: "Brakes", value: dash(decoded.brake_system) },
    );
  }
  fields.push(
    { label: "Unit #", value: dash(unit.unit_number) },
    { label: "FMCSA unit type", value: dash(unit.unit_type) },
    { label: "Plant country", value: dash(decoded.plant_country) },
  );
  return fields;
}

function DecodeGrid({ unit }: { unit: CarrierUnit }) {
  const decoded = unit.decoded;
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4">
      {decoded ? (
        <>
          {!decoded.decode_ok ? (
            <p className="flex items-start gap-1.5 text-xs leading-5 text-label-secondary">
              <IconAlertTriangle
                className="mt-0.5 size-3.5 shrink-0 text-accent-orange"
                aria-hidden
              />
              <span>
                The VIN decoder flagged this VIN
                {decoded.error_text ? `: ${decoded.error_text}` : ""} — it may have been mistyped on
                the inspection report.
              </span>
            </p>
          ) : null}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">
            {decodeFields(decoded, unit).map((field) => (
              <div key={field.label} className="min-w-0">
                <dt className="text-xs text-label-tertiary">{field.label}</dt>
                <dd className="text-sm break-words text-label">{field.value}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <p className="text-sm text-label-tertiary">
          {unit.vin
            ? "This VIN isn't decoded yet — make, model and year fill in on a later refresh."
            : "No VIN on the inspection reports, so this vehicle can't be decoded."}
        </p>
      )}
      <p className="text-xs text-label-tertiary">
        Seen on {formatCount(unit.times_inspected)} inspection
        {unit.times_inspected === 1 ? "" : "s"} · first {formatDate(unit.first_seen)} · last{" "}
        {formatDate(unit.last_seen)}
      </p>
    </div>
  );
}

const tableClass = "rounded-xl border border-line bg-surface";
const headClass = "text-xs font-medium tracking-wide text-label-tertiary uppercase";
const rowClass = "border-line hover:bg-transparent";

function PlatesTable({ plates }: { plates: UnitPlate[] }) {
  if (plates.length === 0) return null;
  return (
    <DetailBlock title={`Plates (${plates.length})`}>
      <div className={cn(tableClass, "overflow-x-auto")}>
        <Table>
          <TableHeader>
            <TableRow className={rowClass}>
              <TableHead className={headClass}>Plate</TableHead>
              <TableHead className={headClass}>First seen</TableHead>
              <TableHead className={headClass}>Last seen</TableHead>
              <TableHead className={cn(headClass, "text-right")}>Inspections</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {plates.map((plate) => (
              <TableRow key={`${plate.plate}:${plate.state ?? ""}`} className={rowClass}>
                <TableCell className="font-mono text-label">
                  {formatPlate(plate.plate, plate.state)}
                </TableCell>
                <TableCell className="text-label-secondary">
                  {formatDate(plate.first_seen)}
                </TableCell>
                <TableCell className="text-label-secondary">
                  {formatDate(plate.last_seen)}
                </TableCell>
                <TableCell className="text-right tabular-nums text-label-secondary">
                  {formatCount(plate.times_seen)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </DetailBlock>
  );
}

function InspectionHistory({ inspections }: { inspections: UnitInspection[] }) {
  if (inspections.length === 0) {
    return <p className="text-sm text-label-tertiary">No inspections listed for this vehicle.</p>;
  }
  return (
    <div className={cn(tableClass, "overflow-x-auto")}>
      <Table>
        <TableHeader>
          <TableRow className={rowClass}>
            <TableHead className={headClass}>Date</TableHead>
            <TableHead className={headClass}>Report</TableHead>
            <TableHead className={headClass}>Level</TableHead>
            <TableHead className={headClass}>State</TableHead>
            <TableHead className={headClass}>Result</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {inspections.map((inspection) => (
            <TableRow key={inspection.inspection_id} className={rowClass}>
              <TableCell className="text-label">{formatDate(inspection.inspection_date)}</TableCell>
              <TableCell className="font-mono text-label-secondary">
                {dash(inspection.report_number ?? `#${inspection.inspection_id}`)}
              </TableCell>
              <TableCell className="text-label-secondary">{inspectionLevel(inspection)}</TableCell>
              <TableCell className="text-label-secondary">{dash(inspection.state)}</TableCell>
              <TableCell>
                <InspectionResultChips inspection={inspection} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

const chipClass =
  "inline-flex h-5 items-center rounded-full px-2 text-[11px] leading-none font-medium";

function InspectionResultChips({ inspection }: { inspection: UnitInspection }) {
  const result = inspectionResult(inspection);
  if (result.kind === "unknown") return <span className="text-label-tertiary">{DASH}</span>;
  if (result.kind === "clean") {
    return <span className={cn(chipClass, "bg-accent-green/10 text-accent-green")}>Clean</span>;
  }
  return (
    <span className="inline-flex flex-wrap gap-1">
      {result.violations > 0 ? (
        <span className={cn(chipClass, "bg-accent-yellow/15 text-label")}>
          {result.violations} viol
        </span>
      ) : null}
      {result.outOfService > 0 ? (
        <span className={cn(chipClass, "bg-accent-red/10 text-accent-red")}>
          {result.outOfService} OOS
        </span>
      ) : null}
    </span>
  );
}

function CrashesBlock({ crashes }: { crashes: CarrierCrash[] }) {
  const { current, historical } = splitBySmsWindow(crashes);
  return (
    <DetailBlock title={`Crashes with this VIN (${crashes.length})`}>
      {current.length === 0 && historical.length === 0 ? (
        <p className="text-sm text-label-tertiary">No crashes on record with this VIN.</p>
      ) : null}
      {current.length > 0 ? <CrashList crashes={current} /> : null}
      {current.length === 0 && historical.length > 0 ? (
        <p className="text-sm text-label-tertiary">None in the last 24 months.</p>
      ) : null}
      <HistoricalSection count={historical.length}>
        <CrashList crashes={historical} showAge />
      </HistoricalSection>
    </DetailBlock>
  );
}

function CrashList({ crashes, showAge = false }: { crashes: CarrierCrash[]; showAge?: boolean }) {
  return (
    <ul className={cn(tableClass, "divide-y divide-line")}>
      {crashes.map((crash) => (
        <li
          key={crash.crash_id}
          className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-2.5 text-sm"
        >
          <span className="text-label">{formatDate(crash.crash_date)}</span>
          <span className="text-label-secondary">
            {crash.location?.trim() || formatCityState(crash.city, crash.state)}
          </span>
          <span className="text-label-secondary">
            {formatCount(crash.fatalities ?? null)} fatal · {formatCount(crash.injuries ?? null)}{" "}
            injured · tow-away {dash(crash.tow_away)}
          </span>
          {crash.retained_by_rooler ? (
            <span className="text-xs text-label-tertiary">Kept by Rooler — no longer on FMCSA</span>
          ) : null}
          {showAge ? (
            <span className="ml-auto text-xs text-label-tertiary">
              {formatAgeMonths(crash.age_months)}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
