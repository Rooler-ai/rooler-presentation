"use client";

import { useDragScroll } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { copyToClipboardWithToast } from "@/shared/ui/copy-to-clipboard";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import {
  IconCheckCircle,
  IconContainer,
  IconCopy06,
  IconInfoCircle,
  IconMarkerPin04,
} from "@/shared/ui/icons";

import type { Waypoint } from "../../model/types";
import { capitalize, dash, formatScheduled } from "./formatters";

export function WaypointStatusChip({ status }: { status: Waypoint["waypoint_status"] }) {
  const variant =
    status === "completed" ? "completed" : status === "arrived" ? "arrived" : "default";
  return (
    <span
      className={cn(
        "flex h-6 items-center gap-1 rounded-lg border border-line bg-surface px-1.5 text-xs font-medium",
        variant === "completed" && "text-primary",
        variant === "arrived" && "text-accent-blue",
        variant === "default" && "text-label-secondary",
      )}
    >
      {capitalize(status)}
      {/* Only the finished state carries a glyph — the Figma `Status` chip
          (4533:62364) keeps its check-circle hidden on Arrived. */}
      {variant === "completed" ? <IconCheckCircle className="h-3.5 w-3.5" /> : null}
    </span>
  );
}

export function TypeLabel({ type }: { type: Waypoint["type"] }) {
  const isPickup = type === "pickup";
  return (
    <span
      className={cn(
        "flex items-center gap-1.5 text-sm font-medium",
        isPickup ? "text-accent-orange" : "text-accent-blue",
      )}
    >
      {isPickup ? <IconContainer className="h-4 w-4" /> : <IconMarkerPin04 className="h-4 w-4" />}
      {isPickup ? "Pickup" : "Dropoff"}
    </span>
  );
}

interface PlaceLocationSource {
  street1?: string | null;
  city?: string | null;
  state?: string | null;
  postal_code?: string | null;
  full_address?: string | null;
}

/** The street line alone — the row splits it from the city / state cell. */
function placeStreet(place: PlaceLocationSource | null | undefined): string {
  return dash(place?.street1 || place?.full_address);
}

/** "City ST 89437" — the row's second address cell. */
function placeCityState(place: PlaceLocationSource | null | undefined): string {
  return dash([place?.city, place?.state, place?.postal_code].filter(Boolean).join(" ") || null);
}

function placeLocation(place: PlaceLocationSource | null | undefined): string {
  if (!place) return "—";
  const line2 = [place.city, place.state, place.postal_code].filter(Boolean).join(" ");
  return place.street1 || line2
    ? `${place.street1 ?? ""} ${line2}`.trim()
    : dash(place.full_address);
}

interface WaypointCardProps {
  waypoint: Waypoint;
  index: number;
  selected: boolean;
  disabled?: boolean;
  onSelect: (uuid: string) => void;
}

function WaypointCard({ waypoint, index, selected, disabled, onSelect }: WaypointCardProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onSelect(waypoint.uuid)}
      aria-pressed={selected}
      className={cn(
        "flex w-[245px] shrink-0 flex-col overflow-hidden rounded-xl border bg-surface-card text-left",
        /* Figma edges the selected card in a flat 2px blue (689:9881). Drawn
           as the 1px border plus a 1px inset outline rather than `border-2`,
           so picking a card never nudges its contents by a pixel. */
        selected ? "border-primary outline-1 -outline-offset-1 outline-primary" : "border-line",
        disabled && "opacity-50",
      )}
    >
      <div className="flex h-12 items-center justify-between border-b border-line bg-surface-tertiary px-3">
        <TypeLabel type={waypoint.type} />
        <span className="flex items-center gap-0.5">
          <WaypointStatusChip status={waypoint.waypoint_status} />
          <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-line bg-surface text-xs font-semibold text-label">
            {index + 1}
          </span>
        </span>
      </div>

      <div className="px-3 pt-2">
        <div className="text-[13px] leading-4 font-medium text-label-tertiary">Name</div>
        <div className="truncate text-[13px] leading-4 font-medium text-label">
          {dash(waypoint.place?.display_name || waypoint.place?.name)}
        </div>
      </div>
      <div className="mt-2 border-t border-dashed border-line" />
      <div className="px-3 pt-2">
        <div className="text-[13px] leading-[18px] font-medium text-label-tertiary">Location</div>
        <div className="line-clamp-2 text-[13px] leading-[18px] font-medium text-label">
          {placeLocation(waypoint.place)}
        </div>
      </div>
      <div className="mt-2 border-t border-dashed border-line" />
      <div className="space-y-2 px-3 pt-2 pb-3">
        <div className="flex gap-1.5 text-[13px] leading-[18px] font-medium">
          <span className="text-label-tertiary">Start time:</span>
          <span className="text-label">
            {formatScheduled(waypoint.scheduled_start_date, waypoint.scheduled_start_time)}
          </span>
        </div>
        <div className="flex gap-1.5 text-[13px] leading-[18px] font-medium">
          <span className="text-label-tertiary">End time:</span>
          <span className="text-label">
            {formatScheduled(waypoint.scheduled_end_date, waypoint.scheduled_end_time)}
          </span>
        </div>
      </div>
    </button>
  );
}

/** A 13px label-over-value cell of the row; its width is the row grid's column. */
function RowCell({
  label,
  value,
  copy,
  squeezable,
  className,
}: {
  label: string;
  value: string;
  /**
   * Adds the grey copy glyph at the cell's right edge after a real value (the
   * Load Information canon).
   */
  copy?: string;
  /** The cell shrinks on a narrow band — its truncated value opens in a tooltip. */
  squeezable?: boolean;
  className?: string;
}) {
  const hasValue = value !== "—";
  const text = <span className="min-w-0 flex-1 truncate text-label">{value}</span>;
  return (
    <div
      className={cn(
        "flex h-full min-w-0 flex-col justify-center border-r border-line px-3 text-[13px] leading-[18px] font-medium last:border-r-0",
        className,
      )}
    >
      <span className="truncate text-label-tertiary">{label}</span>
      <span className="flex min-w-0 items-center gap-2">
        {squeezable && hasValue ? (
          <Tooltip>
            <TooltipTrigger asChild>{text}</TooltipTrigger>
            <TooltipContent>{value}</TooltipContent>
          </Tooltip>
        ) : (
          text
        )}
        {copy && hasValue ? (
          <button
            type="button"
            aria-label={`Copy ${copy}`}
            onClick={(e) => {
              e.stopPropagation();
              void copyToClipboardWithToast(value, copy);
            }}
            className="shrink-0 text-label-tertiary hover:text-label-secondary"
          >
            <IconCopy06 className="size-4" />
          </button>
        ) : null}
      </span>
    </div>
  );
}

/**
 * The stop's special instructions behind an info glyph (Figma 4670:92275) —
 * the band's last cell, only on a stop that has any. Hover or focus shows
 * them; the glyph is its own control, so pressing it never selects the stop.
 */
function InstructionsCell({ instructions }: { instructions: string }) {
  return (
    <div className="flex h-full items-center justify-center border-r border-line last:border-r-0">
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label="Special instructions"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            className="cursor-pointer text-label-tertiary hover:text-label-secondary"
          >
            <IconInfoCircle className="size-4" aria-hidden />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-80">
          <p className="font-medium">Special instructions</p>
          <p className="whitespace-pre-line">{instructions}</p>
        </TooltipContent>
      </Tooltip>
    </div>
  );
}

/**
 * The band's columns — the same template on every row, so the rows line up
 * like a table. Figma's fixed widths (4498:60215) assume a 1223px band;
 * the Trip tab's column is often far narrower (the rail takes 401px), so only
 * the lead cell, the times and the info glyph keep a fixed width — the name
 * and the address share what is left and truncate into tooltips, and nothing
 * is clipped. 208 holds "Dropoff" beside the "Completed ✓" chip; 148 holds
 * "2026-10-06 (08:00)".
 */
const ROW_COLUMNS =
  "grid-cols-[208px_minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1.25fr)_148px_148px_40px]";

/**
 * A stop as one 56px band (Figma 4498:60215): type + status in a tinted lead
 * cell, then Name, Street, City State, Start time, End time — and the info
 * glyph when the stop carries special instructions (without one, End time
 * runs to the edge). The selected stop wears the 2px primary edge, drawn as
 * border + inset outline so nothing shifts.
 */
function WaypointRow({ waypoint, selected, disabled, onSelect }: WaypointCardProps) {
  const instructions = waypoint.special_instructions?.trim();
  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-pressed={selected}
      aria-disabled={disabled || undefined}
      onClick={() => !disabled && onSelect(waypoint.uuid)}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(waypoint.uuid);
        }
      }}
      className={cn(
        /* The 2px selected edge (Figma 4498:60215) is a permanent inset
           outline that only changes colour, so picking a stop never nudges the
           cells — and no `outline-none` here: it would win over `outline-2`
           and thin the edge back to the 1px border. Focus gets the ring. */
        "grid h-14 w-full cursor-pointer overflow-hidden rounded-xl border bg-surface-card text-left outline-2 -outline-offset-2 outline-transparent focus-visible:ring-[3px] focus-visible:ring-ring/50",
        ROW_COLUMNS,
        selected ? "border-primary outline-primary" : "border-line",
        disabled && "cursor-default opacity-50",
      )}
    >
      <div className="flex h-full min-w-0 items-center justify-between gap-2 border-r border-line bg-surface-tertiary px-3">
        <TypeLabel type={waypoint.type} />
        <WaypointStatusChip status={waypoint.waypoint_status} />
      </div>
      <RowCell
        label="Name"
        value={dash(waypoint.place?.display_name || waypoint.place?.name)}
        squeezable
      />
      <RowCell label="Street" value={placeStreet(waypoint.place)} copy="street" squeezable />
      <RowCell
        label="City State"
        value={placeCityState(waypoint.place)}
        copy="city and state"
        squeezable
      />
      <RowCell
        label="Start time:"
        value={formatScheduled(waypoint.scheduled_start_date, waypoint.scheduled_start_time)}
      />
      <RowCell
        label="End time:"
        value={formatScheduled(waypoint.scheduled_end_date, waypoint.scheduled_end_time)}
        className={instructions ? undefined : "col-span-2"}
      />
      {instructions ? <InstructionsCell instructions={instructions} /> : null}
    </div>
  );
}

export interface WaypointCardsProps {
  waypoints: Waypoint[];
  selectedUuid: string | null;
  onSelect: (uuid: string) => void;
  /** Cards rendered but not clickable (e.g. invalid split boundaries). */
  disabledUuids?: ReadonlySet<string>;
  /**
   * `card` — the 245px tiles in a sideways strip (the split dialog).
   * `row` — one full-width band per stop, stacked (the Trip tab, Figma 4498:60189).
   */
  variant?: "card" | "row";
}

/** The load's stops, as tiles in a sideways strip or as stacked rows; click selects one. */
export function WaypointCards({
  waypoints,
  selectedUuid,
  onSelect,
  disabledUuids,
  variant = "card",
}: WaypointCardsProps) {
  const scrollRef = useDragScroll<HTMLDivElement>();

  if (!waypoints.length) {
    return <p className="text-sm text-label-tertiary">No waypoints yet.</p>;
  }

  if (variant === "row") {
    return (
      <div className="flex flex-col gap-1">
        {waypoints.map((waypoint, index) => (
          <WaypointRow
            key={waypoint.uuid}
            waypoint={waypoint}
            index={index}
            selected={waypoint.uuid === selectedUuid}
            disabled={disabledUuids?.has(waypoint.uuid)}
            onSelect={onSelect}
          />
        ))}
      </div>
    );
  }

  return (
    <div ref={scrollRef} className="scrollbar-hide flex gap-2 overflow-x-auto">
      {waypoints.map((waypoint, index) => (
        <WaypointCard
          key={waypoint.uuid}
          waypoint={waypoint}
          index={index}
          selected={waypoint.uuid === selectedUuid}
          disabled={disabledUuids?.has(waypoint.uuid)}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
