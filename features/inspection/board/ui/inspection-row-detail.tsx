"use client";

import { SAFETY_TONE_CLASSES, SafetyPill } from "@/entities/safety";
import type { InspectionRead, InspectionViolationRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatMoney } from "@/shared/lib/format";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { GridTable, gridTableBodyCellClass, gridTableHeadCellClass } from "@/shared/ui/grid-table";

import { useInspectionBoardDetail } from "../hooks/use-board-queries";
import { formatBoardDay, formatBoardLongDay, formatClock } from "../lib/dates";
import {
  equipmentFleetText,
  levelFactText,
  linkMethodLabel,
  unitKindLabel,
} from "../lib/row-cells";
import {
  isViolationRemoved,
  smsBasicsText,
  smsWeightText,
  violationMathText,
  violationStatusText,
} from "../lib/status-text";
import { boardTextClass } from "./tone-classes";
import { ScopedLink } from "@/shared/ui";

const UNIT_CHIP: Record<string, string> = {
  Truck: SAFETY_TONE_CLASSES.attention.pill,
  Trailer: SAFETY_TONE_CLASSES.success.pill,
  Driver: SAFETY_TONE_CLASSES.neutral.pill,
  Unit: SAFETY_TONE_CLASSES.neutral.pill,
};

/** The row's square-cornered chips keep `rounded-md` over the pill's full round. */
const chip = "rounded-md";

/** An expanded row (`GET /safety/inspections/{uuid}`): SMS strip, facts, equipment, violations. */
export function InspectionRowDetail({ uuid }: { uuid: string }) {
  const { data, isPending, isError } = useInspectionBoardDetail(uuid, true);

  if (isPending) {
    return (
      <div className="flex flex-col gap-3 py-3" aria-hidden>
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  if (isError || !data) {
    return <p className="py-3 text-[13px] text-label-secondary">Couldn’t load this inspection.</p>;
  }
  return <DetailBody inspection={data} />;
}

function DetailBody({ inspection }: { inspection: InspectionRead }) {
  const sms = inspection.sms;
  const points = sms?.counts ? (sms.points ?? 0) : null;
  const violations = [...(inspection.violations ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  const equipment = inspection.equipment ?? [];
  const notOurs = inspection.record_source === "not_ours";
  const driverName = inspection.first_driver?.full_name?.trim();
  const unitOf = (violation: InspectionViolationRead): string => {
    if (violation.unit_position === null || violation.unit_position === undefined) return "Driver";
    const unit = equipment.find((e) => e.unit_position === violation.unit_position);
    return unitKindLabel(unit?.unit_kind);
  };

  const facts: Array<{ term: string; value: string; className?: string; href?: string }> = [
    {
      term: "Report number",
      value: inspection.report_number ?? "—",
      href: `/safety/inspection/${inspection.uuid}`,
    },
    {
      term: "Date and time",
      value:
        [formatBoardLongDay(inspection.inspection_date), formatClock(inspection.inspection_time)]
          .filter((part) => part && part !== "—")
          .join(", ") || "—",
    },
    {
      term: "Level",
      value: levelFactText(inspection.inspection_level, inspection.inspection_level_label),
    },
    {
      term: "Location",
      value: [inspection.location, inspection.state].filter(Boolean).join(", ") || "—",
    },
    notOurs
      ? { term: "Driver", value: "None of yours", className: "text-accent-red" }
      : driverName
        ? {
            term: "Driver",
            value: [driverName, linkMethodLabel(inspection.driver_link_method)]
              .filter(Boolean)
              .join(" · "),
          }
        : { term: "Driver", value: "Not picked yet", className: "text-accent-violet" },
  ];
  if (inspection.reported_carrier_name) {
    facts.push({
      term: "Carrier name on report",
      value: inspection.reported_carrier_name,
      className: inspection.carrier_name_is_ours === false ? "text-accent-red" : undefined,
    });
  }
  if (inspection.gross_weight_lbs !== null && inspection.gross_weight_lbs !== undefined) {
    facts.push({
      term: "Gross weight",
      value: `${inspection.gross_weight_lbs.toLocaleString("en-US")} lbs`,
    });
  }
  if (inspection.shipper_name) facts.push({ term: "Shipper", value: inspection.shipper_name });
  if (inspection.ticket) {
    const { ticket } = inspection;
    const court = ticket.court_date ? `court ${formatBoardDay(ticket.court_date)}` : null;
    facts.push({
      term: "Ticket",
      value: [ticket.code, ticket.fine_amount ? formatMoney(ticket.fine_amount) : null, court]
        .filter(Boolean)
        .join(" · "),
      className:
        ticket.court_date && ticket.court_outcome !== "paid" ? "text-accent-orange" : undefined,
    });
  }

  return (
    <div className="flex flex-col gap-4 pt-2 pb-4">
      <div className="flex flex-col gap-1 rounded-[10px] bg-surface-secondary px-3.5 py-3">
        <span className="font-mono text-xs tracking-[0.06em] text-label-secondary uppercase">
          SMS points today
        </span>
        <span
          className={cn(
            "text-xl font-semibold tabular-nums",
            points !== null && points > 0 ? "text-accent-orange" : "text-label",
          )}
        >
          {points === null ? "—" : points}
        </span>
        <span className="text-[13px] text-label">
          {smsBasicsText(sms, inspection.record_source)}
        </span>
        {smsWeightText(sms) ? (
          <span className="text-[13px] text-label-secondary">{smsWeightText(sms)}</span>
        ) : null}
      </div>

      <dl className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-x-5 gap-y-2.5">
        {facts.map((fact) => (
          <div key={fact.term} className="flex min-w-0 flex-col">
            <dt className="text-xs text-label-secondary">{fact.term}</dt>
            <dd className={cn("font-medium break-words text-label", fact.className)}>
              {fact.href ? (
                <ScopedLink href={fact.href} className="text-primary hover:underline">
                  {fact.value}
                </ScopedLink>
              ) : (
                fact.value
              )}
            </dd>
          </div>
        ))}
      </dl>

      {equipment.length > 0 ? (
        <GridTable minWidth="min-w-[520px]">
          <TableHeader className="bg-surface-secondary">
            <TableRow>
              <TableHead className={cn(gridTableHeadCellClass, "w-24")}>Unit</TableHead>
              <TableHead className={gridTableHeadCellClass}>VIN</TableHead>
              <TableHead className={cn(gridTableHeadCellClass, "w-[120px]")}>Plate</TableHead>
              <TableHead className={gridTableHeadCellClass}>In your fleet</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {equipment.map((unit) => {
              const kind = unitKindLabel(unit.unit_kind);
              const fleet = equipmentFleetText(unit);
              return (
                <TableRow key={unit.uuid}>
                  <TableCell className={gridTableBodyCellClass}>
                    <SafetyPill className={cn(chip, UNIT_CHIP[kind])}>{kind}</SafetyPill>
                  </TableCell>
                  <TableCell
                    className={cn(gridTableBodyCellClass, "font-mono text-xs wrap-anywhere")}
                  >
                    {unit.vin ?? "—"}
                  </TableCell>
                  <TableCell className={gridTableBodyCellClass}>
                    {[unit.plate_state, unit.plate].filter(Boolean).join(" ") || "—"}
                  </TableCell>
                  <TableCell className={cn(gridTableBodyCellClass, boardTextClass(fleet.tone))}>
                    {fleet.text}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </GridTable>
      ) : null}

      {violations.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {violations.map((violation) => {
            const removed = isViolationRemoved(violation);
            const math = violationMathText(violation.math);
            const status = violationStatusText(violation.status);
            const unit = unitOf(violation);
            return (
              <li
                key={violation.uuid}
                className={cn(
                  "flex flex-col gap-1.5 rounded-[10px] border px-3.5 py-3",
                  removed
                    ? "border-line bg-surface-secondary"
                    : violation.out_of_service
                      ? "border-accent-red/40 bg-accent-red/5"
                      : "border-accent-orange/30 bg-accent-orange/5",
                )}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "font-mono text-[13px] font-medium text-label",
                      removed && "line-through",
                    )}
                  >
                    {violation.code}
                  </span>
                  <SafetyPill className={cn(chip, UNIT_CHIP[unit])}>{unit}</SafetyPill>
                  {violation.out_of_service ? (
                    <SafetyPill className={cn(chip, "font-semibold")} tone="danger">
                      Out of service
                    </SafetyPill>
                  ) : null}
                  <SafetyPill className={chip} tone="muted">
                    {violation.severity_weight === null || violation.severity_weight === undefined
                      ? "not scored"
                      : `severity ${violation.severity_weight}`}
                  </SafetyPill>
                </div>
                {violation.description ? (
                  <p className="text-sm text-label">{violation.description}</p>
                ) : null}
                <p className="text-[13px] text-label-secondary">
                  {violation.basic_name && violation.basic !== "none"
                    ? violation.basic_name
                    : "Not in a BASIC"}
                </p>
                {math.text ? (
                  <p className={cn("font-mono text-xs", boardTextClass(math.tone))}>{math.text}</p>
                ) : null}
                {status.text ? (
                  <p className={cn("text-[13px]", boardTextClass(status.tone))}>{status.text}</p>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-[13px] text-accent-green">
          {inspection.record_source === "report_only"
            ? "No violations on the paper report. It counts as a clean inspection once FMCSA posts it."
            : "No violations. A clean inspection still counts: it lowers your average."}
        </p>
      )}
    </div>
  );
}
