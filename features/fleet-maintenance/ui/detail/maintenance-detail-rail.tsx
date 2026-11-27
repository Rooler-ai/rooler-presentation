"use client";

import type { ReactNode } from "react";

import { useEntityDetailUrlOpeners, useTruckTelematics } from "@/shared/hooks";
import { DetailSideCard, DetailSideCardRow, EntityLink, StatusBadge } from "@/shared/ui";
import { Avatar, AvatarFallback } from "@/shared/ui/components/avatar";
import { IconAlertTriangle, IconCalendar, IconSpeedometer03 } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import {
  formatDate,
  formatDaysUntilDue,
  formatMiles,
  formatMilesUntilDue,
} from "../../lib/formatters";
import { getDisplayStatusInfo } from "../../model/display-status-config";
import type { MaintenanceRead } from "../../model/types";

function initials(name?: string | null): string {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** Placeholder for a field the record does not carry. */
function Empty({ children = "—" }: { children?: ReactNode }) {
  return <span className="text-label-tertiary">{children}</span>;
}

type RailRow = { label: string; value: ReactNode };

function RailRows({ rows }: { rows: RailRow[] }) {
  return (
    <>
      {rows.map(({ label, value }) => (
        <DetailSideCardRow key={label} label={`${label} :`}>
          <div className="truncate">{value}</div>
        </DetailSideCardRow>
      ))}
    </>
  );
}

/**
 * The "how far from due" line of a tracking card (Figma 4469:71576): a card-
 * background pill, an icon and the figure in green while there is time left,
 * red once it is overdue. One pill per card — a schedule is either ahead or
 * behind, never both.
 */
function DueStatePill({
  overdue,
  icon,
  children,
}: {
  overdue: boolean;
  icon: "calendar" | "gauge";
  children: ReactNode;
}) {
  const Icon = overdue ? IconAlertTriangle : icon === "calendar" ? IconCalendar : IconSpeedometer03;
  return (
    <div
      className={cn(
        "flex w-full items-center gap-2 rounded-[14px] border border-line bg-surface-card px-3 py-2 text-sm/5 font-medium",
        overdue ? "text-accent-red" : "text-accent-green",
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      {children}
    </div>
  );
}

/** Due-state pill of the record (Overdue / Due soon / …) — shared by both rail faces. */
export function MaintenanceStatusBadge({ maintenance }: { maintenance: MaintenanceRead }) {
  const info = getDisplayStatusInfo(maintenance.display_status);
  return info ? <StatusBadge label={info.label} color={info.color} /> : null;
}

/** "Created" / "Updated" rows — shared by both rail faces. */
export function MaintenanceRecordTimestamps({ maintenance }: { maintenance: MaintenanceRead }) {
  return (
    <RailRows
      rows={[
        { label: "Created", value: formatDate(maintenance.created_at) },
        { label: "Updated", value: formatDate(maintenance.updated_at) },
      ]}
    />
  );
}

/** The record's title, or its number when it has none. */
export const maintenanceHeading = (m: MaintenanceRead): string =>
  m.title?.trim() ||
  (m.maintenance_number != null ? `Maintenance #${m.maintenance_number}` : "Maintenance");

export interface MaintenanceDetailRailProps {
  maintenance: MaintenanceRead;
}

/**
 * Read face of the right rail — the fleet-task canon: a title, a rule, then
 * "Label :" → value rows and the description. It carries no controls; every field is edited through
 * the page's Edit mode (`MaintenanceEditRail`), so there is one way to change a
 * record and one place to commit it.
 */
export function MaintenanceDetailRail({ maintenance: m }: MaintenanceDetailRailProps) {
  const { truckPageHref, trailerPageHref } = useEntityDetailUrlOpeners();

  // Live odometer for meter-based items, falling back to the value the backend
  // synced onto the record.
  const { data: telematics } = useTruckTelematics(
    m.track_by_miles ? (m.truck?.uuid ?? null) : null,
  );
  const currentOdometer = telematics?.odometer ?? m.current_odometer ?? null;

  /* One unit row, not Truck plus Trailer: the API takes exactly one. */
  const unit: RailRow = m.trailer
    ? {
        label: "Trailer",
        value: m.trailer.trailer_number ? (
          <EntityLink href={trailerPageHref(m.trailer.uuid)}>{m.trailer.trailer_number}</EntityLink>
        ) : (
          <Empty />
        ),
      }
    : {
        label: "Truck",
        value: m.truck?.truck_number ? (
          <EntityLink href={truckPageHref(m.truck.uuid)}>{m.truck.truck_number}</EntityLink>
        ) : (
          <Empty />
        ),
      };

  const details: RailRow[] = [
    {
      label: "Number",
      value: m.maintenance_number != null ? `#${m.maintenance_number}` : <Empty />,
    },
    unit,
    { label: "Category", value: m.procedure_category?.name ?? <Empty /> },
    { label: "Procedure", value: m.procedure?.name ?? <Empty /> },
    {
      label: "Assignee",
      value: m.assignee ? (
        <span className="flex items-center gap-2">
          <Avatar className="size-5 shrink-0 text-[10px]">
            <AvatarFallback>{initials(m.assignee.full_name)}</AvatarFallback>
          </Avatar>
          <span className="truncate">{m.assignee.full_name}</span>
        </span>
      ) : (
        <Empty>Unassigned</Empty>
      ),
    },
    { label: "Department", value: m.department?.name ?? <Empty /> },
    { label: "Recurring", value: m.is_recurring ? "Yes" : "No" },
    { label: "Active", value: m.is_active !== false ? "Yes" : "No" },
  ];

  const byDate: RailRow[] = [
    {
      label: "Next due",
      value: m.next_due_date ? formatDate(m.next_due_date) : <Empty>Not set</Empty>,
    },
    {
      label: "Interval",
      value: m.date_interval_days != null ? `${m.date_interval_days} days` : <Empty />,
    },
    {
      label: "Advance notice",
      value: m.date_advance_notice_days != null ? `${m.date_advance_notice_days} days` : <Empty />,
    },
  ];
  const daysOverdue = m.days_until_due != null && m.days_until_due < 0;

  const byMiles: RailRow[] = [
    {
      label: "Next due",
      value: m.next_due_miles != null ? formatMiles(m.next_due_miles) : <Empty>Not set</Empty>,
    },
    {
      label: "Interval",
      value: m.odometer_interval_miles != null ? formatMiles(m.odometer_interval_miles) : <Empty />,
    },
    {
      label: "Advance notice",
      value: m.miles_advance_notice != null ? formatMiles(m.miles_advance_notice) : <Empty />,
    },
    { label: "Current odometer", value: formatMiles(currentOdometer) },
  ];
  const milesOverdue = m.miles_until_due != null && Number(m.miles_until_due) < 0;

  return (
    <>
      <DetailSideCard
        title={maintenanceHeading(m)}
        className="[&_h3]:min-w-0 [&_h3]:truncate"
        action={<MaintenanceStatusBadge maintenance={m} />}
      >
        <RailRows rows={details} />
        {/* The note can run to several lines, so it gets the card's full width
            under its label instead of the 132px label column. */}
        <div className="flex flex-col gap-1 pt-1 text-sm/5 font-medium">
          <span className="text-label-secondary">Description :</span>
          {m.note?.trim() ? (
            <p className="whitespace-pre-wrap text-label">{m.note}</p>
          ) : (
            <p className="text-label-tertiary">No description.</p>
          )}
        </div>
        <MaintenanceRecordTimestamps maintenance={m} />
      </DetailSideCard>

      <DetailSideCard title="Tracking by date">
        {m.track_by_date ? (
          <>
            <RailRows rows={byDate} />
            {m.days_until_due != null ? (
              <DueStatePill overdue={daysOverdue} icon="calendar">
                {formatDaysUntilDue(m.days_until_due)}
              </DueStatePill>
            ) : null}
          </>
        ) : (
          <p className="text-sm/5 text-label-secondary">Not tracked by date.</p>
        )}
      </DetailSideCard>

      {/* The rail's last card grows to the bottom of the band on a tall screen,
          so the page's gray never shows under it. */}
      <DetailSideCard title="Tracking by miles" className="flex-1">
        {m.track_by_miles ? (
          <>
            <RailRows rows={byMiles} />
            {m.miles_until_due != null && m.miles_until_due !== "" ? (
              <DueStatePill overdue={milesOverdue} icon="gauge">
                {formatMilesUntilDue(m.miles_until_due)}
              </DueStatePill>
            ) : null}
          </>
        ) : (
          <p className="text-sm/5 text-label-secondary">Not tracked by miles.</p>
        )}
      </DetailSideCard>
    </>
  );
}
