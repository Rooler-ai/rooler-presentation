"use client";

import type { CarrierInspection, InspectionViolationItem } from "@/shared/api/generated/models";
import { IconClipboardCheck, IconClock, IconTruck01 } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { dash, formatCount, formatDate } from "../../lib";
import { RoolerEstimateLabel } from "../common";
import {
  basicGroupLine,
  countTone,
  formatPlate,
  formatPounds,
  formatTimeRange,
  severityPill,
  timeWeightLine,
  vehicleKindLabel,
  violationScoreLine,
  violationUnitKind,
} from "./format";
import { DetailGrid, DetailHeading, StatTiles } from "./record-ui";

/** The expanded body of one inspection row (inspection_detail.png) — rendered from the row itself. */
export function InspectionDetail({ inspection }: { inspection: CarrierInspection }) {
  const violations = inspection.violations ?? [];
  const vehicles = inspection.vehicles ?? [];

  return (
    <div className="flex flex-col gap-5">
      <SmsImpactBlock inspection={inspection} />

      <StatTiles
        className="lg:grid-cols-4"
        items={[
          {
            label: "Total violations",
            value: formatCount(inspection.violations_total),
            tone: countTone(inspection.violations_total, "warning"),
          },
          {
            label: "OOS violations",
            value: formatCount(inspection.out_of_service_total),
            tone: countTone(inspection.out_of_service_total, "danger"),
          },
          {
            label: "Driver violations",
            value: formatCount(inspection.driver_violations),
            tone: countTone(inspection.driver_violations, "warning"),
          },
          {
            label: "Vehicle violations",
            value: formatCount(inspection.vehicle_violations),
            tone: countTone(inspection.vehicle_violations, "warning"),
          },
        ]}
      />

      <section className="flex flex-col gap-3">
        <DetailHeading icon={<IconClock className="size-4" aria-hidden />}>
          Inspection information
        </DetailHeading>
        <DetailGrid
          items={[
            { label: "Date", value: formatDate(inspection.inspection_date) },
            {
              label: "Local time",
              value: formatTimeRange(inspection.start_time, inspection.end_time),
            },
            { label: "Report number", value: dash(inspection.report_number) },
            { label: "Inspection level", value: dash(inspection.level_name) },
            { label: "State", value: dash(inspection.report_state) },
            { label: "Location", value: dash(inspection.location) },
            { label: "Shipper name", value: dash(inspection.shipper_name) },
            { label: "Accident related", value: dash(inspection.post_crash) },
            { label: "GVW", value: formatPounds(inspection.gross_combination_weight) },
            { label: "Carrier name on report", value: dash(inspection.reported_carrier_name) },
          ]}
        />
      </section>

      {vehicles.length > 0 ? (
        <section className="flex flex-col gap-2">
          <DetailHeading icon={<IconTruck01 className="size-4" aria-hidden />}>
            Equipment inspected
          </DetailHeading>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-[11px] tracking-wide text-label-tertiary uppercase">
                  <th className="py-2 pr-3 font-normal">Unit type</th>
                  <th className="py-2 pr-3 font-normal">VIN</th>
                  <th className="py-2 pr-3 font-normal">License</th>
                  <th className="py-2 font-normal">Make</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {vehicles.map((vehicle, index) => (
                  <tr key={`${vehicle.unit_number ?? "u"}-${index}`}>
                    <td className="py-2 pr-3">
                      <span
                        className={cn(
                          "inline-flex h-5 items-center rounded-full px-2 text-[11px] font-medium uppercase",
                          vehicle.category === "trailer"
                            ? "bg-accent-green/10 text-accent-green"
                            : "bg-accent-violet/10 text-accent-violet",
                        )}
                      >
                        {vehicleKindLabel(vehicle)}
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono text-xs text-label-secondary">
                      {dash(vehicle.vin)}
                    </td>
                    <td className="py-2 pr-3 font-mono text-xs text-label-secondary">
                      {formatPlate(vehicle.license_plate, vehicle.license_state)}
                    </td>
                    <td className="py-2 text-label">{dash(vehicle.make)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="flex flex-col gap-2">
        <DetailHeading icon={<IconClipboardCheck className="size-4" aria-hidden />}>
          Violations
        </DetailHeading>
        {violations.length === 0 ? (
          <p className="text-sm text-label-secondary">
            {inspection.violations_total === 0
              ? "No violations recorded on this inspection."
              : "FMCSA didn't list the violations for this inspection."}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {violations.map((violation, index) => (
              <ViolationCard
                key={`${violation.code ?? "v"}-${index}`}
                violation={violation}
                kind={violationUnitKind(violation, vehicles)}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** "Estimated SMS impact today: N pts" — Rooler's estimate, never FMCSA's figure. */
function SmsImpactBlock({ inspection }: { inspection: CarrierInspection }) {
  const impact = inspection.sms_impact;
  if (!impact) return null;
  const points = impact.points ?? inspection.estimated_sms_points;
  const timing = timeWeightLine(impact);
  const basics = impact.by_basic ?? [];

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="text-xs font-medium tracking-wide text-label-secondary uppercase">
          Estimated SMS impact today
        </span>
        <span className="text-lg font-semibold text-primary tabular-nums">
          {points === undefined ? "—" : `${formatCount(points)} pts`}
        </span>
        <RoolerEstimateLabel tooltip="Rooler's estimate from FMCSA's published SMS inputs and formula — not an FMCSA figure or a safety rating." />
      </div>
      {basics.length > 0 ? (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-label-secondary">
          {basics.map((basic) => (
            <span key={basic.basic}>
              {basic.basic_name?.trim() || basic.basic}{" "}
              <span className="font-semibold text-label tabular-nums">
                {formatCount(basic.points)}
              </span>
              {basic.capped ? (
                <span className="text-label-tertiary"> (capped at 30 per inspection)</span>
              ) : null}
            </span>
          ))}
        </div>
      ) : null}
      {timing ? <p className="text-xs text-label-secondary">{timing}</p> : null}
      {impact.methodology ? (
        <p className="text-[11px] text-label-tertiary">{impact.methodology}</p>
      ) : null}
    </div>
  );
}

const KIND_LABEL = { driver: "Driver", vehicle: "Vehicle", trailer: "Trailer" } as const;

function ViolationCard({
  violation,
  kind,
}: {
  violation: InspectionViolationItem;
  kind: "driver" | "vehicle" | "trailer";
}) {
  const group = basicGroupLine(violation);
  const score = violationScoreLine(violation);
  const oos = violation.out_of_service === true;

  return (
    <li
      className={cn(
        "flex flex-col gap-1 rounded-xl border px-3 py-2.5",
        oos ? "border-accent-red/40 bg-accent-red/5" : "border-line bg-surface",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-medium text-label">{dash(violation.code)}</span>
        <span className="inline-flex h-5 items-center rounded-full bg-accent-yellow/20 px-2 text-[11px] font-medium text-label-secondary uppercase">
          {KIND_LABEL[kind]}
        </span>
        {oos ? (
          <span className="text-[11px] font-semibold text-accent-red uppercase">OOS</span>
        ) : null}
        <span className="inline-flex h-5 items-center rounded-full border border-line px-2 text-[11px] font-medium text-label-secondary">
          {severityPill(violation.severity_weight)}
        </span>
      </div>
      <p className="text-sm text-label">{dash(violation.description)}</p>
      {group ? <p className="text-xs text-label-secondary">{group}</p> : null}
      {score ? <p className="text-xs text-label-tertiary">{score}</p> : null}
    </li>
  );
}
