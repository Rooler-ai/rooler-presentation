"use client";

import type { ReactNode } from "react";

import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { CompanyBadge, EntityLink, StatusBadge, useShowCompanyColumn } from "@/shared/ui";

import { formatDate, formatDaysUntilDue } from "../lib/formatters";
import { getDisplayStatusInfo } from "../model/display-status-config";
import type { MaintenanceListRead } from "../model/types";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 text-sm/5 font-medium">
      <span className="w-[84px] shrink-0 text-label-secondary">{label} :</span>
      <div className="min-w-0 flex-1 break-words text-label">{children}</div>
    </div>
  );
}

/**
 * Hover card of a maintenance event on the calendar: what it is, which unit
 * (linked to its page) and when — enough to tell events apart without opening each one. Rows the record
 * does not carry are left out rather than shown as dashes; the card is a glance,
 * not a form. Same "Label :" rows as the detail page's rail.
 */
export function MaintenanceEventPreview({ maintenance: m }: { maintenance: MaintenanceListRead }) {
  const status = getDisplayStatusInfo(m.display_status);
  const { truckPageHref, trailerPageHref } = useEntityDetailUrlOpeners();
  // The calendar spans several companies — the card names the carrier.
  const showCompany = useShowCompanyColumn();
  // The row is named by the unit's TYPE and its value is the number, linked to
  // the unit's page (`?from=` included, so its back arrow returns to the calendar).
  const unit = m.trailer
    ? {
        label: "Trailer",
        number: m.trailer.trailer_number,
        href: trailerPageHref(m.trailer.uuid),
      }
    : m.truck
      ? { label: "Truck", number: m.truck.truck_number, href: truckPageHref(m.truck.uuid) }
      : null;
  const procedure = [m.procedure_category?.name, m.procedure?.name].filter(Boolean).join(" · ");
  const heading =
    m.title?.trim() ||
    (m.maintenance_number != null ? `Maintenance #${m.maintenance_number}` : "Maintenance");
  const repeats = m.is_recurring
    ? m.date_interval_days != null
      ? `Every ${m.date_interval_days} days`
      : "Recurring"
    : "One-time";

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words text-base/5 font-semibold text-label">{heading}</p>
          {m.title?.trim() && m.maintenance_number != null ? (
            <p className="text-xs/4 font-medium text-label-tertiary">
              Maintenance #{m.maintenance_number}
            </p>
          ) : null}
        </div>
        {status ? (
          <StatusBadge label={status.label} color={status.color} className="shrink-0 text-xs" />
        ) : null}
      </div>

      <div className="h-px w-full bg-line" />

      <div className="flex flex-col gap-1.5">
        {showCompany ? (
          <Row label="Company">
            <CompanyBadge company={m.company} />
          </Row>
        ) : null}
        {m.next_due_date ? (
          <Row label="Due">
            {formatDate(m.next_due_date)}
            {m.days_until_due != null ? (
              <span className="text-label-secondary">
                {" "}
                · {formatDaysUntilDue(m.days_until_due).toLowerCase()}
              </span>
            ) : null}
          </Row>
        ) : null}
        {unit ? (
          <Row label={unit.label}>
            {unit.number ? (
              <EntityLink href={unit.href}>{unit.number}</EntityLink>
            ) : (
              <span className="text-label-tertiary">No number</span>
            )}
          </Row>
        ) : null}
        {procedure ? <Row label="Procedure">{procedure}</Row> : null}
        <Row label="Assignee">
          {m.assignee?.full_name ?? <span className="text-label-tertiary">Unassigned</span>}
        </Row>
        <Row label="Repeats">{repeats}</Row>
        {m.task_total ? (
          <Row label="Task lines">
            {m.task_done ?? 0} of {m.task_total} done
          </Row>
        ) : null}
      </div>
    </div>
  );
}
