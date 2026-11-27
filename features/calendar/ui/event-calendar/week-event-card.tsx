"use client";

import {
  Fragment,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type Ref,
} from "react";

import { cn } from "@/shared/lib/cn";
import { logger } from "@/shared/lib";
import { CompanyBadge, useShowCompanyColumn } from "@/shared/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconCheck, IconCheckCircle, IconCopy06 } from "@/shared/ui/icons";
import { showErrorToast } from "@/shared/ui/toast-helpers";

import { eventAccentClass } from "../../lib/event-accent";
import { stripRateSuffix } from "../../lib/utils";
import type { CalendarEvent } from "../../model/types";
import { AssignmentSnapshotMark } from "./assignment-snapshot-mark";
import { EventNotesPopover } from "./event-notes-popover";

/** Backend-built load route: the stops' states joined by "-" ("TX-AZ-CA"). */
const STATE_ROUTE = /^[A-Z]{2}(-[A-Z]{2})*$/;

/** "TX-AZ-CA" → "TX → AZ → CA"; any other description is shown as typed. */
function routeLabel(description: string): string {
  return STATE_ROUTE.test(description) ? description.split("-").join(" → ") : description;
}

/** The card's fill: its accent (the border's colour) at 10% over the surface. */
const ACCENT_TINT = {
  backgroundColor: "color-mix(in oklab, var(--event-accent) 10%, var(--color-surface))",
};

/** Event-type codes the empty cell's "+" menu stores as the title, shown as that menu names them. */
const EVENT_TYPE_LABELS: Record<string, string> = {
  HOME: "Home",
  VACATION: "Vacation",
  INSPECTION: "Inspection",
  REST: "Rest",
};

const NOTES_TRIGGER =
  "absolute top-2 right-1.5 z-10 cursor-pointer rounded p-0.5 hover:bg-surface-tertiary";

interface WeekEventCardProps {
  event: CalendarEvent;
  onClick: (e: MouseEvent) => void;
  onOpenLoad?: (loadId: string) => void;
}

/**
 * One gross-board event on the week view (Figma 4984:78894): an accent rule on
 * the top and left edges over a 10% accent fill. A load shows its number on an
 * accent chip and the route, then rate · miles · rate-per-mile; any other
 * event (Home, Vacation, a draft …) its name and a notes chip. It fills its
 * cells edge to edge — the card IS the cell's content, not a bar inside it.
 * Under several selected companies the row's company takes the chip after the
 * route (logo / initials, the name on hover) — a driver works for one company
 * at a time, but the board lists the organization's drivers together.
 */
export function WeekEventCard({ event, onClick, onOpenLoad }: WeekEventCardProps) {
  const isLoad = event.objectType === "load";
  const showCompany = useShowCompanyColumn();
  const companyMark =
    showCompany && event.company ? (
      <CompanyBadge company={event.company} compact className="shrink-0" />
    ) : null;
  const title =
    event.objectType === "draft" && !event.title
      ? "Draft"
      : stripRateSuffix(EVENT_TYPE_LABELS[event.title] ?? event.title ?? "");
  const label = isLoad ? `#${title}` : title;
  const route = isLoad && event.description ? routeLabel(event.description) : null;

  const metrics = [
    event.revenue != null ? `$${event.revenue.toLocaleString()}` : null,
    event.miles != null ? `${event.miles.toLocaleString()} mile` : null,
    event.revenue != null && event.miles ? `$${(event.revenue / event.miles).toFixed(2)}/mi` : null,
  ].filter((metric): metric is string => metric !== null);
  const shipmentId = isLoad ? event.meta?.shipment_id : undefined;

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick(e as unknown as MouseEvent);
    }
  };

  const metricsLine =
    metrics.length > 0 || shipmentId ? (
      <OverflowTooltip text={[...metrics, shipmentId].filter(Boolean).join(" · ")}>
        <div
          className={cn(
            "flex min-w-0 items-center gap-1.5 overflow-hidden text-xs leading-4 font-medium whitespace-nowrap text-label-secondary",
            isLoad && "px-2",
          )}
        >
          {metrics.map((metric, index) => (
            <Fragment key={metric}>
              {index > 0 && <MetricDivider />}
              <span className="shrink-0">{metric}</span>
            </Fragment>
          ))}
          {shipmentId && (
            <>
              {metrics.length > 0 && <MetricDivider />}
              <ShipmentId value={shipmentId} />
            </>
          )}
        </div>
      </OverflowTooltip>
    ) : null;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      className={cn(
        "group/card relative flex h-full w-full cursor-pointer overflow-hidden border-t-2 border-l-2 border-(--event-accent) text-left outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/50",
        isLoad ? "flex-col justify-between py-2.5" : "items-center justify-between gap-2 px-3 py-2",
        eventAccentClass(event.color),
      )}
      style={ACCENT_TINT}
    >
      {isLoad ? (
        <>
          <EventNotesPopover
            event={event}
            triggerClassName={NOTES_TRIGGER}
            // An empty "+" on every card would crowd the grid — it shows on hover.
            addTriggerClassName={cn(
              NOTES_TRIGGER,
              "opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100",
            )}
          />

          <div className="flex min-w-0 items-center gap-1 pr-7">
            <span className="inline-flex shrink-0 items-center gap-1 rounded-r-[10px] bg-(--event-accent) px-2 py-1 text-xs leading-4 font-medium text-white">
              <AssignmentSnapshotMark snapshot={event.assignmentSnapshot} size={11} />
              {event.loadUuid && onOpenLoad ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenLoad(event.loadUuid!);
                  }}
                  className="cursor-pointer hover:underline"
                >
                  {label}
                </button>
              ) : (
                <span className="max-w-40 truncate">{label}</span>
              )}
            </span>
            {route && (
              <>
                <span className="inline-flex h-6 min-w-0 items-center rounded-[10px] border border-line bg-surface px-2 text-xs leading-4 font-medium text-label">
                  <OverflowTooltip text={route}>
                    <span className="truncate">{route}</span>
                  </OverflowTooltip>
                </span>
              </>
            )}
            {companyMark}
            {event.meta?.done && (
              <IconCheckCircle className="size-4 shrink-0 text-accent-green" aria-label="Done" />
            )}
          </div>

          {metricsLine}
        </>
      ) : (
        /* Home / Vacation / Draft … (Figma 5083:95173): the name, and the notes chip. */
        <>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="flex min-w-0 items-center gap-1 text-xs leading-4 font-medium text-label">
              <AssignmentSnapshotMark snapshot={event.assignmentSnapshot} size={11} />
              <OverflowTooltip text={label}>
                <span className="truncate">{label}</span>
              </OverflowTooltip>
            </span>
            {metricsLine}
          </div>
          <span className="flex shrink-0 items-center gap-1">
            {companyMark}
            <EventNotesPopover event={event} appearance="chip" />
          </span>
        </>
      )}
    </div>
  );
}

/**
 * The full text of a card line that the card's width cut short, on hover. A
 * line that fits shows no tooltip — it would only repeat what is visible.
 * `children` is the clipping element itself (`truncate` / `overflow-hidden`).
 */
function OverflowTooltip({ text, children }: { text: string; children: ReactElement }) {
  const triggerRef = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);

  const isClipped = () => {
    const el = triggerRef.current;
    return Boolean(el && el.scrollWidth > el.clientWidth);
  };

  return (
    <Tooltip open={open} onOpenChange={(next) => setOpen(next && isClipped())}>
      {/* `asChild`: the ref lands on the child (a span / div), not a button. */}
      <TooltipTrigger asChild ref={triggerRef as Ref<HTMLButtonElement>}>
        {children}
      </TooltipTrigger>
      <TooltipContent className="tabular-nums" onClick={(e) => e.stopPropagation()}>
        {text}
      </TooltipContent>
    </Tooltip>
  );
}

function MetricDivider() {
  return <span className="h-3 w-px shrink-0 bg-line" aria-hidden />;
}

/** The load's shipment id, copyable from a hover button. */
function ShipmentId({ value }: { value: string }) {
  const [isCopied, setIsCopied] = useState(false);

  const handleCopy = async (e: MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (error) {
      // Clipboard access is refused in insecure contexts / without focus — an
      // expected outcome, so a breadcrumb rather than an event; the user still
      // needs to know the copy did not happen.
      logger.addBreadcrumb({
        category: "ui.clipboard",
        message: "shipment id copy refused",
        data: { name: error instanceof Error ? error.name : typeof error },
        level: "warning",
      });
      showErrorToast("Could not copy the shipment ID.");
    }
  };

  return (
    <span className="group/ship inline-flex min-w-0 items-center gap-0.5 font-semibold text-label">
      <span className="truncate">{value}</span>
      <button
        type="button"
        onClick={handleCopy}
        className="shrink-0 rounded p-0.5 opacity-0 group-hover/ship:opacity-100 hover:bg-surface-tertiary focus-visible:opacity-100"
        title={isCopied ? "Copied!" : "Copy shipment ID"}
        aria-label="Copy shipment ID"
      >
        {isCopied ? <IconCheck className="size-3" /> : <IconCopy06 className="size-3" />}
      </button>
    </span>
  );
}
