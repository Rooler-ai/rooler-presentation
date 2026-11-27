"use client";

import type { OpenWorkOrder, OverviewMaintenance } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { formatDate, formatMiles } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { EntityLink, ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconArrowNarrowRight, IconTool01 } from "@/shared/ui/icons";

import { nextServiceLine, workOrderRepairHref } from "../../../lib/truck-overview";
import { OverviewCard } from "./overview-card";
import { useScopeKey } from "@/shared/tenancy";

const joinParts = (...parts: (string | null | undefined)[]) =>
  parts.filter(Boolean).join(" · ") || null;

/** Work orders shown on the card; the rest are a "See all" away on the Maintenance tab. */
const WORK_ORDERS_SHOWN = 4;

/** One cell of the figures strip: tertiary label over the value. */
function Figure({
  label,
  value,
  sub,
  subTone,
}: {
  label: string;
  value: string | null;
  sub?: string | null;
  subTone?: "danger";
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 px-3 py-2">
      <span className="text-sm/5 font-medium text-label-tertiary">{label}</span>
      <span className="truncate text-sm/5 font-semibold text-label">{value ?? "--"}</span>
      {sub ? (
        <span
          className={cn(
            "truncate text-xs/4.5 font-medium",
            subTone === "danger" ? "text-accent-red" : "text-label-tertiary",
          )}
        >
          {sub}
        </span>
      ) : null}
    </div>
  );
}

function WorkOrderRow({
  order,
  repairHref,
}: {
  order: OpenWorkOrder;
  /** The violation's repair form on its inspection; null → the arrow opens the work order. */
  repairHref: string | null;
}) {
  const { workOrderPageHref } = useEntityDetailUrlOpeners();
  const meta = joinParts(
    order.opened_on ? `Opened ${formatDate(order.opened_on)}` : null,
    order.location,
    order.from_text,
  );
  const number = order.number || "Work order";
  return (
    <li className="flex items-center gap-2 px-3 py-2">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate text-sm/6 font-medium text-label">
          <EntityLink href={workOrderPageHref(order.uuid)}>{number}</EntityLink>
          {order.title ? <span className="ml-3">{order.title}</span> : null}
        </p>
        {meta ? (
          <p className="truncate text-xs/4.5 font-medium text-label-tertiary">{meta}</p>
        ) : null}
      </div>
      <Button
        asChild
        variant="outline"
        className="size-8 shrink-0 rounded-full border-line bg-surface-secondary p-0 text-label hover:bg-surface-tertiary"
      >
        <ScopedLink
          href={repairHref ?? workOrderPageHref(order.uuid)}
          aria-label={repairHref ? `Mark ${number} repaired` : `Open ${number}`}
          title={repairHref ? "Mark repaired" : "Open the work order"}
        >
          <IconArrowNarrowRight className="size-4" aria-hidden="true" />
        </ScopedLink>
      </Button>
    </li>
  );
}

/**
 * The truck's maintenance card (§35, Figma 5864:91548, two thirds of the row
 * beside Specifications): one bordered list — a shaded strip with the
 * odometer, the last service and the next one (with how far off it is, red
 * when overdue), then the open work orders, each with its number linking to
 * it and a round arrow: the violation's repair form for a work order from a
 * roadside violation (§36 "Mark repaired", needs `inspection:update`), else
 * the work order. The first four are shown, "See all N" opens the Maintenance
 * tab. The odometer's source (the server's note) sits under the title.
 * Without `maintenance:read` the services come back null (shown as "--");
 * without `work_order:read` the work orders are null and left out.
 */
export function TruckMaintenanceCard({
  maintenance,
  maintenanceHref,
  className,
}: {
  maintenance: OverviewMaintenance;
  /** The truck's Maintenance tab; null hides "See all". */
  maintenanceHref: string | null;
  className?: string;
}) {
  const scopeKey = useScopeKey();
  const canRepair = useCan(PERMISSIONS.INSPECTION_UPDATE);
  const repairHref = (order: OpenWorkOrder): string | null =>
    scopeKey && canRepair ? workOrderRepairHref(order) : null;
  const last = maintenance.last_service;
  const next = maintenance.next_service;
  const nextLine = next ? nextServiceLine(next) : null;
  const orders = maintenance.open_work_orders;

  return (
    <OverviewCard
      icon={IconTool01}
      title="Maintenance"
      subtitle={maintenance.note}
      className={className}
    >
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="grid grid-cols-1 divide-y divide-line bg-surface-secondary sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <Figure
            label="Odometer"
            value={maintenance.odometer ? formatMiles(maintenance.odometer) : null}
          />
          <Figure
            label="Last service"
            value={
              last
                ? joinParts(
                    last.title,
                    last.on ? formatDate(last.on) : null,
                    last.miles ? formatMiles(last.miles) : null,
                  )
                : null
            }
          />
          <Figure
            label="Next service"
            value={
              next
                ? joinParts(next.title, next.due_miles ? `at ${formatMiles(next.due_miles)}` : null)
                : null
            }
            sub={nextLine}
            subTone={next?.eta_text === "overdue" ? "danger" : undefined}
          />
        </div>
        {orders ? (
          orders.length === 0 ? (
            <p className="border-t border-line px-3 py-2 text-sm/5 font-medium text-label-tertiary">
              No open work orders.
            </p>
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {orders.slice(0, WORK_ORDERS_SHOWN).map((order) => (
                <WorkOrderRow key={order.uuid} order={order} repairHref={repairHref(order)} />
              ))}
              {orders.length > WORK_ORDERS_SHOWN && maintenanceHref ? (
                <li className="px-3 py-2">
                  <ScopedLink
                    href={maintenanceHref}
                    className="text-sm/5 font-semibold text-primary underline-offset-2 hover:underline"
                  >
                    See all {orders.length} open work orders
                  </ScopedLink>
                </li>
              ) : null}
            </ul>
          )
        ) : null}
      </div>
    </OverviewCard>
  );
}
