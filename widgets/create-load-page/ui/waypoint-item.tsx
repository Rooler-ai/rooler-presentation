"use client";

import { memo, useCallback, useId } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import { cn } from "@/shared/lib/cn";
import {
  editTextareaClass,
  EntitySelect,
  FloatingLabel,
  PillTabs,
  floatingFieldFloatedPadding,
  floatingFieldSelectClassName,
} from "@/shared/ui";
import { Textarea } from "@/shared/ui/components/textarea";
import { DateTimePicker } from "@/shared/ui/datetime-picker";
import {
  IconChevronDown,
  IconContainer,
  IconDotsVertical,
  IconMarkerPin04,
  IconXClose,
} from "@/shared/ui/icons";

import type { Waypoint } from "../hooks/use-waypoints-state";

const TYPE_ITEMS = [
  {
    value: "pickup" as const,
    label: "Pickup",
    icon: <IconContainer className="size-4 text-accent-orange" aria-hidden="true" />,
  },
  {
    value: "dropoff" as const,
    label: "Dropoff",
    icon: <IconMarkerPin04 className="size-4 text-primary" aria-hidden="true" />,
  },
];

/** 50px trigger frame shared by the collapsed row and the remove button. */
const frameClass = "rounded-xl border border-line bg-surface";

export interface WaypointItemProps {
  waypoint: Waypoint;
  index: number;
  totalWaypoints: number;
  onToggle: (index: number) => void;
  onUpdate: (index: number, updated: Partial<Waypoint>) => void;
  onRemove: (index: number) => void;
  onAddPlace: (waypointId: string) => void;
  /** Schema violation on the start datetime (stop scheduled before the previous one). */
  startTimeError?: string;
  /** Schema violation on the end datetime (end earlier than start). */
  endTimeError?: string;
}

/**
 * One waypoint of the create-load page (Figma 2144:175801) — a 50px row with a
 * drag handle, colored Pickup/Dropoff badge and chevron, expanding into the
 * grey panel with the type toggle, location picker, start/end times and the
 * stop's special instructions. Same state contract as the old drawer item
 * (`useWaypointsState`); the instructions box is bound to the form directly.
 */
export const WaypointItem = memo(function WaypointItem({
  waypoint,
  index,
  totalWaypoints,
  onToggle,
  onUpdate,
  onRemove,
  onAddPlace,
  startTimeError,
  endTimeError,
}: WaypointItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: waypoint.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const isPickup = waypoint.type === "pickup";
  const locationId = useId();
  const handleToggle = useCallback(() => onToggle(index), [onToggle, index]);
  const handleRemove = useCallback(() => onRemove(index), [onRemove, index]);
  const handleAddPlace = useCallback(() => onAddPlace(waypoint.id), [onAddPlace, waypoint.id]);

  const row = (
    <div className="flex w-full items-center gap-2">
      <button
        type="button"
        onClick={handleToggle}
        className={cn(
          frameClass,
          "flex h-[50px] min-w-0 flex-1 items-center justify-between px-3 text-left",
        )}
      >
        <span className="flex min-w-0 items-center gap-3">
          <span
            className="shrink-0 cursor-grab touch-none active:cursor-grabbing"
            {...attributes}
            {...listeners}
            onClick={(e) => e.stopPropagation()}
          >
            <IconDotsVertical className="size-5 text-label-secondary" aria-hidden="true" />
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            {isPickup ? (
              <IconContainer className="size-4 text-accent-orange" aria-hidden="true" />
            ) : (
              <IconMarkerPin04 className="size-4 text-primary" aria-hidden="true" />
            )}
            <span
              className={cn(
                "text-sm font-medium",
                isPickup ? "text-accent-orange" : "text-primary",
              )}
            >
              {isPickup ? "Pickup" : "Dropoff"}
            </span>
          </span>
          {waypoint.place_label ? (
            <span className="truncate text-sm font-medium text-label">{waypoint.place_label}</span>
          ) : null}
        </span>
        <IconChevronDown
          className={cn(
            "size-5 shrink-0 text-label transition-transform duration-150",
            waypoint.isOpen && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {totalWaypoints > 2 ? (
        <button
          type="button"
          onClick={handleRemove}
          aria-label="Remove waypoint"
          className={cn(frameClass, "flex size-[50px] shrink-0 items-center justify-center")}
        >
          <IconXClose className="size-5 text-label" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );

  if (!waypoint.isOpen) {
    return (
      <div ref={setNodeRef} style={style}>
        {row}
      </div>
    );
  }

  return (
    <div ref={setNodeRef} style={style} className="rounded-xl border border-line bg-surface-card">
      <div className="rounded-xl bg-surface">{row}</div>
      {/* A named group: every stop has the same "Location" / "Start time"
          controls, and without it a screen reader (and a scenario) cannot tell
          the first stop's from the second's. */}
      <div role="group" aria-label={`Stop ${index + 1}`} className="flex flex-col gap-1.5 p-3">
        <PillTabs
          items={TYPE_ITEMS}
          value={waypoint.type}
          onChange={(type) => onUpdate(index, { ...waypoint, type })}
          itemClassName="w-[100px]"
          className="rounded-xl"
        />

        <div className="group relative w-full">
          <FloatingLabel
            standalone
            htmlFor={locationId}
            floated={Boolean(waypoint.place_uuid)}
            floatOnFocus={false}
          >
            Location
          </FloatingLabel>
          <EntitySelect
            entityType="place"
            triggerId={locationId}
            value={waypoint.place_uuid}
            onChange={(uuid) => onUpdate(index, { ...waypoint, place_uuid: uuid })}
            onSelect={(option) =>
              onUpdate(index, {
                ...waypoint,
                place_uuid: option?.value ?? null,
                place_label: option?.label ?? "",
              })
            }
            placeholder=""
            showAddButton
            onAddClick={handleAddPlace}
            className={cn(
              floatingFieldSelectClassName,
              waypoint.place_uuid && floatingFieldFloatedPadding,
            )}
          />
        </div>

        {/* 24-hour, like the load detail edit stops, the read-only cards and
            the API — all of which speak `HH:MM`. */}
        <div className="flex gap-1.5">
          <div className="min-w-0 flex-1">
            <DateTimePicker
              date={waypoint.scheduled_start_date}
              time={waypoint.scheduled_start_time}
              onDateChange={(date) => onUpdate(index, { ...waypoint, scheduled_start_date: date })}
              onTimeChange={(time) => onUpdate(index, { ...waypoint, scheduled_start_time: time })}
              placeholder="Start time"
              hourCycle={24}
              className={cn(
                "h-[50px] rounded-xl border-line bg-surface text-sm font-medium text-label shadow-none",
                startTimeError && "border-destructive",
              )}
            />
          </div>
          <div className="min-w-0 flex-1">
            <DateTimePicker
              date={waypoint.scheduled_end_date}
              time={waypoint.scheduled_end_time}
              onDateChange={(date) => onUpdate(index, { ...waypoint, scheduled_end_date: date })}
              onTimeChange={(time) => onUpdate(index, { ...waypoint, scheduled_end_time: time })}
              placeholder="End time"
              hourCycle={24}
              minDate={waypoint.scheduled_start_date}
              className={cn(
                "h-[50px] rounded-xl border-line bg-surface text-sm font-medium text-label shadow-none",
                endTimeError && "border-destructive",
              )}
            />
          </div>
        </div>
        {startTimeError || endTimeError ? (
          <p className="text-sm text-destructive">{startTimeError ?? endTimeError}</p>
        ) : null}

        <div className="flex">
          {/* Written through `onUpdate` like the row's other values, not as a
              form field of its own: a `Controller` that mounts when the row
              opens registers during render and made React warn "Cannot update
              a component (ManualCreateForm) while rendering (Controller)". */}
          <Textarea
            value={waypoint.special_instructions ?? ""}
            onChange={(event) =>
              onUpdate(index, { ...waypoint, special_instructions: event.target.value })
            }
            placeholder="Special instructions"
            aria-label="Special instructions"
            className={cn(editTextareaClass, "min-w-0 flex-1")}
          />
        </div>
      </div>
    </div>
  );
});
