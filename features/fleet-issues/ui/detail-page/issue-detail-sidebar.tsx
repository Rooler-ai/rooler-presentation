"use client";

import type { ReactNode } from "react";

import { DetailSideCard, DetailSideCardRow, EntityLink, StatusBadge } from "@/shared/ui";
import { useEntityDetailUrlOpeners, useReverseGeocodedAddress } from "@/shared/hooks";
import { Avatar, AvatarFallback } from "@/shared/ui/components/avatar";

import { formatIssueDate } from "../../lib/formatters";
import { getDisplayStatusInfo } from "../../model/display-status-config";
import { ISSUE_STATUS_COLUMNS } from "../../model/status-columns";
import type { IssueRead } from "../../model/types";

function initials(name?: string | null): string {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

/** Placeholder for a field the record does not carry. Default em dash; pass
 *  children when the absence has a name of its own ("Unassigned", "Not set"). */
function Empty({ children = "—" }: { children?: ReactNode }) {
  return <span className="text-label-tertiary">{children}</span>;
}

/**
 * Lifecycle + due-state badges for the rail card's header slot — shared by the
 * read and edit faces so pressing Edit does not drop them. Renders nothing
 * (not an empty span) when neither applies.
 */
export function IssueStatusBadges({
  status,
  displayStatus,
}: {
  status: { label: string; color: string } | null | undefined;
  displayStatus: { label: string; color: string } | null | undefined;
}) {
  if (!status && !displayStatus) return null;
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      {status ? <StatusBadge label={status.label} color={status.color} /> : null}
      {displayStatus ? (
        <StatusBadge label={displayStatus.label} color={displayStatus.color} />
      ) : null}
    </span>
  );
}

/** "Created · Updated" footer — the only place the record's own timestamps show. */
export function IssueRecordTimestamps({ issue }: { issue: IssueRead }) {
  return (
    <p className="pt-1 text-xs/4 text-label-tertiary">
      Created {formatIssueDate(issue.created_at)} · Updated {formatIssueDate(issue.updated_at)}
    </p>
  );
}

export interface IssueDetailSidebarProps {
  issue: IssueRead;
}

/**
 * Read face of the right rail's fields panel (Figma 3260:71776): the task's
 * title, a rule, then "Label :" → value rows on the shared 132px label column.
 * Every field here is edited through the page's Edit mode (`IssueEditSidebar`)
 * — the rail carries no controls of its own, so the page has exactly one way
 * to change a task and one place to commit it.
 *
 * Paints its own `bg-surface`: the page's `<aside>` is a `gap-1` column on the
 * secondary background, and the 4px seam below this card is what separates it
 * from the shop-activity block.
 */
export function IssueDetailSidebar({ issue }: IssueDetailSidebarProps) {
  const status = ISSUE_STATUS_COLUMNS.find((column) => column.id === issue.status);
  const displayStatus = getDisplayStatusInfo(issue.display_status);
  const taskNumber = issue.issue_number != null ? `Task #${issue.issue_number}` : "Task";
  /* One unit row, not a Truck row plus a Trailer row: the API takes exactly one,
     so a permanently empty second row would only ask the reader to work out
     which of the two is the real one. */
  /* Every referenced record that has a page of its own is a link to it,
     `?from=` included so its back arrow returns here. The assignee is a user
     — no detail page — so it stays text. */
  const { driverPageHref, truckPageHref, trailerPageHref, workOrderPageHref } =
    useEntityDetailUrlOpeners();
  const unit = issue.trailer
    ? {
        label: "Trailer",
        value: issue.trailer.trailer_number ? (
          <EntityLink href={trailerPageHref(issue.trailer.uuid)}>
            {issue.trailer.trailer_number}
          </EntityLink>
        ) : null,
      }
    : {
        label: "Truck",
        value: issue.truck?.truck_number ? (
          <EntityLink href={truckPageHref(issue.truck.uuid)}>{issue.truck.truck_number}</EntityLink>
        ) : null,
      };

  /* The record stores only a pin. The address is the geocoder's guess at the
     nearest place (same hook, same cache as the Location card's heading) and
     the decimals are what was actually saved — both shown, because a guess
     alone would overstate what the record knows. Always the SAVED pin: the
     rail is the read face, and the draft lives under the map while editing. */
  const hasPin = issue.latitude != null && issue.longitude != null;
  const { address, isResolving } = useReverseGeocodedAddress(issue.latitude, issue.longitude);

  const rows: { label: string; value: ReactNode }[] = [
    {
      label: "Assignee",
      value: issue.assignee ? (
        <span className="flex items-center gap-2">
          <Avatar className="size-5 shrink-0 text-[10px]">
            <AvatarFallback>{initials(issue.assignee.full_name)}</AvatarFallback>
          </Avatar>
          <span className="truncate">{issue.assignee.full_name}</span>
        </span>
      ) : (
        <Empty>Unassigned</Empty>
      ),
    },
    {
      label: "Driver",
      value: issue.driver?.full_name ? (
        <EntityLink href={driverPageHref(issue.driver.uuid)}>{issue.driver.full_name}</EntityLink>
      ) : (
        <Empty />
      ),
    },
    { label: unit.label, value: unit.value ?? <Empty /> },
    { label: "Category", value: issue.procedure_category?.name ?? <Empty /> },
    { label: "Procedure", value: issue.procedure?.name ?? <Empty /> },
    {
      label: "Work order",
      value: issue.work_order?.work_order_number ? (
        <EntityLink href={workOrderPageHref(issue.work_order.uuid)}>
          {issue.work_order.work_order_number}
        </EntityLink>
      ) : (
        <Empty />
      ),
    },
    {
      label: "Due date",
      value: issue.due_date ? formatIssueDate(issue.due_date) : <Empty>Not set</Empty>,
    },
    {
      label: "Address",
      value: !hasPin ? (
        <Empty>Not set</Empty>
      ) : address ? (
        <span title={address}>{address}</span>
      ) : isResolving ? (
        <Empty>Locating…</Empty>
      ) : (
        <Empty>Unknown</Empty>
      ),
    },
    {
      label: "Coordinates",
      value: hasPin ? (
        <span className="tabular-nums">
          {issue.latitude!.toFixed(5)}, {issue.longitude!.toFixed(5)}
        </span>
      ) : (
        <Empty>Not set</Empty>
      ),
    },
  ];

  return (
    <DetailSideCard
      title={issue.title?.trim() || taskNumber}
      className="[&_h3]:min-w-0 [&_h3]:truncate"
      /* Neither badge is in the Figma rail, but they are what people come to
         the page to read: the lifecycle status, and the due state (Overdue /
         Due soon) the board shows on every row. An unmapped status is left out
         rather than shown as a raw enum. */
      action={<IssueStatusBadges status={status} displayStatus={displayStatus} />}
    >
      {rows.map(({ label, value }) => (
        // Figma labels carry the trailing " :" — rendered here, not in the shared row.
        <DetailSideCardRow key={label} label={`${label} :`}>
          <div className="truncate">{value}</div>
        </DetailSideCardRow>
      ))}
      <IssueRecordTimestamps issue={issue} />
    </DetailSideCard>
  );
}
