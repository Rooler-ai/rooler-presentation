"use client";

import { useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useQuery } from "@tanstack/react-query";
import { useFormState, useWatch, type UseFormReturn } from "react-hook-form";

import { cn } from "@/shared/lib/cn";
import type { EditWaypointsFormValues } from "@/shared/schemas";
import { useScopeKey } from "@/shared/tenancy";
import { ConfirmDialog, EntitySelect } from "@/shared/ui";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { FormControl, FormField, FormItem } from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconDotsGrid, IconPlus, IconTrash01 } from "@/shared/ui/icons";

import { getPlace, loadsKeys } from "../../api";
import type { DraftWaypoint } from "../../hooks";
import type { Waypoint } from "../../model/types";
import { dash } from "./formatters";
import {
  EditDateTimeField,
  EditReadOnlyField,
  EditSelectShell,
  editSelectClassName,
} from "./edit-field-shell";
import { TypeLabel } from "./waypoint-cards";

export interface StopsEditorProps {
  waypoints: Waypoint[];
  form: UseFormReturn<EditWaypointsFormValues>;
  onReorder: (activeUuid: string, overUuid: string) => void;
  onAdd: (type: "pickup" | "dropoff") => void;
  onRemove: (uuid: string) => void;
  drafts: DraftWaypoint[];
  onDraftType: (tempId: string, type: "pickup" | "dropoff") => void;
  onDraftPlace: (tempId: string, placeUuid: string) => void;
  onDraftRemove: (tempId: string) => void;
  /** A created stop appends to the load's tail — the current trip's segment.
      False on a historical trip tab: its route already ran, so no add buttons
      (and no drafts, which always belong to the current trip). */
  allowAdd?: boolean;
  disabled: boolean;
}

const stopBadgeClassName =
  "flex size-8 shrink-0 items-center justify-center rounded-[10px] border border-line bg-surface";

function TypeSelect({
  value,
  onChange,
  disabled,
}: {
  value: Waypoint["type"];
  onChange: (type: "pickup" | "dropoff") => void;
  disabled?: boolean;
}) {
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className="h-8 w-auto gap-1.5 rounded-[10px] border-line bg-surface px-3 shadow-none">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="pickup">
          <TypeLabel type="pickup" />
        </SelectItem>
        <SelectItem value="dropoff">
          <TypeLabel type="dropoff" />
        </SelectItem>
      </SelectContent>
    </Select>
  );
}

interface StopCardShellProps {
  index: number;
  dragHandle?: React.ReactNode;
  typeControl: React.ReactNode;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  dragRef?: (node: HTMLElement | null) => void;
  dragStyle?: React.CSSProperties;
}

function StopCardShell({
  index,
  dragHandle,
  typeControl,
  headerRight,
  children,
  className,
  dragRef,
  dragStyle,
}: StopCardShellProps) {
  return (
    <div
      ref={dragRef}
      style={dragStyle}
      className={cn("overflow-hidden rounded-xl border border-line", className)}
    >
      <div className="flex items-center justify-between gap-2 border-b border-line bg-surface-card p-3">
        <div className="flex min-w-0 items-center gap-1">
          {dragHandle}
          <span className={cn(stopBadgeClassName, "text-xs font-semibold text-label")}>
            {index + 1}
          </span>
          {typeControl}
        </div>
        <div className="flex shrink-0 items-center gap-3">{headerRight}</div>
      </div>
      <div className="flex flex-col gap-2 p-3">{children}</div>
    </div>
  );
}

/** Address preview values follow the place picked in the form, not the saved one. */
function useDisplayedPlace(waypoint: Waypoint, selectedPlaceUuid: string | null) {
  const scopeKey = useScopeKey();
  const placeChanged = Boolean(selectedPlaceUuid) && selectedPlaceUuid !== waypoint.place?.uuid;
  const selectedPlace = useQuery({
    queryKey: loadsKeys.placeDetail(scopeKey, selectedPlaceUuid ?? ""),
    queryFn: () => getPlace(selectedPlaceUuid as string),
    enabled: Boolean(scopeKey) && placeChanged,
    staleTime: 5 * 60_000,
  });
  return placeChanged ? (selectedPlace.data ?? null) : (waypoint.place ?? null);
}

interface StopPlaceSource {
  street1?: string | null;
  street2?: string | null;
  city?: string | null;
  state?: string | null;
  postal_code?: string | null;
}

function AddressFields({ place }: { place: StopPlaceSource | null }) {
  return (
    <>
      <EditReadOnlyField label="ADDRESS1" value={dash(place?.street1)} muted />
      <div className="grid min-w-0 grid-cols-3 gap-2">
        <EditReadOnlyField label="CITY" value={dash(place?.city)} muted />
        <EditReadOnlyField label="State" value={dash(place?.state)} muted />
        <EditReadOnlyField label="Zip code" value={dash(place?.postal_code)} muted />
      </div>
    </>
  );
}

/** The date halves of a stop's four date|time cells, and their time twins. */
type StopDateKey =
  "scheduled_start_date" | "scheduled_end_date" | "check_in_date" | "check_out_date";
type StopTimeKey =
  "scheduled_start_time" | "scheduled_end_time" | "check_in_time" | "check_out_time";

/**
 * One date|time cell of a stop, wired to its two form fields. Four of these sit
 * in a stop card — the two actuals and the two scheduled halves — and they only
 * differ by which pair of fields they own, so they share one component rather
 * than four copies of a two-deep `FormField` nest.
 */
function StopDateTimeField({
  form,
  index,
  dateKey,
  timeKey,
  dateLabel,
  timeLabel,
  disabled,
  minDate,
  error,
}: {
  form: UseFormReturn<EditWaypointsFormValues>;
  index: number;
  dateKey: StopDateKey;
  timeKey: StopTimeKey;
  dateLabel: string;
  timeLabel: string;
  disabled?: boolean;
  minDate?: string;
  error?: boolean;
}) {
  return (
    <FormField
      control={form.control}
      name={`waypoints.${index}.${dateKey}` as const}
      render={({ field: dateField }) => (
        <FormField
          control={form.control}
          name={`waypoints.${index}.${timeKey}` as const}
          render={({ field: timeField }) => (
            <EditDateTimeField
              dateLabel={dateLabel}
              timeLabel={timeLabel}
              date={dateField.value}
              time={timeField.value}
              onDateChange={dateField.onChange}
              onTimeChange={timeField.onChange}
              disabled={disabled}
              minDate={minDate}
              error={error}
            />
          )}
        />
      )}
    />
  );
}

interface StopCardProps {
  waypoint: Waypoint;
  index: number;
  edit: StopsEditorProps;
  onRequestRemove: (waypoint: Waypoint) => void;
}

function StopCard({ waypoint, index, edit, onRequestRemove }: StopCardProps) {
  const { form, disabled } = edit;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: waypoint.uuid,
    disabled,
  });
  /* The page re-seeds the form whenever the waypoint list changes, so the
     index lookup guards only the one render in between. */
  const fieldIndex = form.getValues().waypoints.findIndex((w) => w.uuid === waypoint.uuid);

  // "Appointment" = no end window; checking it clears the end fields.
  const [appointment, setAppointment] = useState(
    () => !waypoint.scheduled_end_date && !waypoint.scheduled_end_time,
  );

  const selectedPlaceUuid = useWatch({
    control: form.control,
    name: `waypoints.${fieldIndex}.place_uuid`,
  });
  const place = useDisplayedPlace(waypoint, selectedPlaceUuid ?? null);
  const startDate = useWatch({
    control: form.control,
    name: `waypoints.${fieldIndex}.scheduled_start_date`,
  });
  // The truck cannot leave before it arrived, so the check-out calendar starts
  // at the check-in day; the schema still catches a same-day inversion.
  const checkInDate = useWatch({
    control: form.control,
    name: `waypoints.${fieldIndex}.check_in_date`,
  });
  const { errors } = useFormState({ control: form.control });

  if (fieldIndex < 0) return null;

  const rowErrors = errors.waypoints?.[fieldIndex];
  const startTimeError = rowErrors?.scheduled_start_time?.message;
  const endTimeError = rowErrors?.scheduled_end_time?.message;
  const checkInError = rowErrors?.check_in_time?.message;
  const checkOutError = rowErrors?.check_out_time?.message;
  /* One line under the card carries whichever rule the stop broke — the cells
     themselves only go red, so an unexplained red border can't happen. */
  const scheduleError = startTimeError ?? endTimeError ?? checkInError ?? checkOutError;

  const toggleAppointment = (checked: boolean) => {
    setAppointment(checked);
    if (checked) {
      form.setValue(`waypoints.${fieldIndex}.scheduled_end_date`, "", { shouldDirty: true });
      form.setValue(`waypoints.${fieldIndex}.scheduled_end_time`, "", { shouldDirty: true });
    }
  };

  return (
    <StopCardShell
      index={index}
      className={cn(isDragging && "relative z-10 opacity-90 shadow-lg")}
      dragRef={setNodeRef}
      dragStyle={{ transform: CSS.Transform.toString(transform), transition }}
      dragHandle={
        <button
          type="button"
          aria-label="Reorder stop"
          {...attributes}
          {...listeners}
          className={cn(
            stopBadgeClassName,
            "cursor-grab touch-none text-label-tertiary hover:text-label active:cursor-grabbing",
          )}
        >
          <IconDotsGrid className="size-4" />
        </button>
      }
      typeControl={
        <FormField
          control={form.control}
          name={`waypoints.${fieldIndex}.type`}
          render={({ field }) => (
            <TypeSelect value={field.value} onChange={field.onChange} disabled={disabled} />
          )}
        />
      }
      headerRight={
        <>
          <label className="flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-2 text-sm font-medium text-label">
            <Checkbox
              checked={appointment}
              disabled={disabled}
              onCheckedChange={(checked) => toggleAppointment(checked === true)}
              className="size-4 rounded-[6px] border-[1.5px] border-label-quaternary"
            />
            Mark as appointment
          </label>
          <button
            type="button"
            aria-label="Delete stop"
            disabled={disabled}
            onClick={() => onRequestRemove(waypoint)}
            className="flex size-8 items-center justify-center rounded-[10px] text-label-tertiary hover:text-destructive disabled:opacity-50"
          >
            <IconTrash01 className="size-4" />
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-3">
        <FormField
          control={form.control}
          name={`waypoints.${fieldIndex}.place_uuid`}
          render={({ field }) => (
            <FormItem className="min-w-0 space-y-0">
              <EditSelectShell label="Company name" className="flex-none">
                <FormControl>
                  <EntitySelect
                    entityType="place"
                    value={field.value}
                    onChange={(uuid) => field.onChange(uuid ?? null)}
                    disabled={disabled}
                    className={editSelectClassName}
                  />
                </FormControl>
              </EditSelectShell>
            </FormItem>
          )}
        />
        <AddressFields place={place} />
      </div>
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-3">
        <EditReadOnlyField label="ADDRESS2" value={dash(place?.street2)} muted />
        <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 lg:col-span-2">
          <StopDateTimeField
            form={form}
            index={fieldIndex}
            dateKey="scheduled_start_date"
            timeKey="scheduled_start_time"
            dateLabel="Start date"
            timeLabel="Start time"
            disabled={disabled}
            error={Boolean(startTimeError)}
          />
          {appointment ? null : (
            <StopDateTimeField
              form={form}
              index={fieldIndex}
              dateKey="scheduled_end_date"
              timeKey="scheduled_end_time"
              dateLabel="End date"
              timeLabel="End time"
              disabled={disabled}
              minDate={startDate || undefined}
              error={Boolean(endTimeError)}
            />
          )}
        </div>
      </div>
      {/* The actuals get their own row, starting at the card's left edge: they
          belong to the stop as a whole, not to the address column the schedule
          shares, and tucking them under the planned window left the first
          column empty. Same three-column rhythm, so the cells still line up
          with the row above. */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <StopDateTimeField
          form={form}
          index={fieldIndex}
          dateKey="check_in_date"
          timeKey="check_in_time"
          dateLabel="Check in date"
          timeLabel="Check in time"
          disabled={disabled}
          error={Boolean(checkInError)}
        />
        <StopDateTimeField
          form={form}
          index={fieldIndex}
          dateKey="check_out_date"
          timeKey="check_out_time"
          dateLabel="Check out date"
          timeLabel="Check out time"
          disabled={disabled}
          minDate={checkInDate || undefined}
          error={Boolean(checkOutError)}
        />
      </div>
      {scheduleError ? <p className="text-sm text-destructive">{scheduleError}</p> : null}
    </StopCardShell>
  );
}

function DraftStopCard({
  draft,
  index,
  edit,
}: {
  draft: DraftWaypoint;
  index: number;
  edit: StopsEditorProps;
}) {
  return (
    <StopCardShell
      index={index}
      className="border-dashed"
      typeControl={
        <TypeSelect
          value={draft.type}
          onChange={(type) => edit.onDraftType(draft.tempId, type)}
          disabled={edit.disabled}
        />
      }
      headerRight={
        <button
          type="button"
          aria-label="Delete stop"
          disabled={edit.disabled}
          onClick={() => edit.onDraftRemove(draft.tempId)}
          className="flex size-8 items-center justify-center rounded-[10px] text-label-tertiary hover:text-destructive disabled:opacity-50"
        >
          <IconTrash01 className="size-4" />
        </button>
      }
    >
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-3">
        <EditSelectShell label="Company name" className="flex-none">
          <EntitySelect
            entityType="place"
            value={null}
            onChange={(uuid) => {
              if (uuid) edit.onDraftPlace(draft.tempId, uuid);
            }}
            disabled={edit.disabled}
            className={editSelectClassName}
          />
        </EditSelectShell>
        <p className="self-center text-xs text-label-tertiary lg:col-span-2">
          Pick a place to add this stop — schedule can be set after.
        </p>
      </div>
    </StopCardShell>
  );
}

/** Edit-mode vertical stop cards + add buttons (Figma 501:20522). */
export function StopsEditor(props: StopsEditorProps) {
  const { waypoints, onReorder, onAdd, onRemove, drafts, allowAdd = true, disabled } = props;
  // Stop deletion hits the API immediately, so it must be confirmed first.
  const [pendingDelete, setPendingDelete] = useState<Waypoint | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) onReorder(String(active.id), String(over.id));
  };

  return (
    <div className="flex flex-col gap-3">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext
          items={waypoints.map((w) => w.uuid)}
          strategy={verticalListSortingStrategy}
        >
          <div className="flex flex-col gap-2">
            {waypoints.map((waypoint, index) => (
              <StopCard
                key={waypoint.uuid}
                waypoint={waypoint}
                index={index}
                edit={props}
                onRequestRemove={setPendingDelete}
              />
            ))}
            {allowAdd
              ? drafts.map((draft, draftIndex) => (
                  <DraftStopCard
                    key={draft.tempId}
                    draft={draft}
                    index={waypoints.length + draftIndex}
                    edit={props}
                  />
                ))
              : null}
          </div>
        </SortableContext>
      </DndContext>
      {allowAdd ? (
        <>
          <div className="border-t border-line" />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onAdd("pickup")}
              className="flex h-9 w-[100px] items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface text-sm font-medium text-primary hover:bg-surface-secondary disabled:opacity-50"
            >
              <IconPlus className="size-4" />
              Pickup
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onAdd("dropoff")}
              className="flex h-9 w-[100px] items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface text-sm font-medium text-primary hover:bg-surface-secondary disabled:opacity-50"
            >
              <IconPlus className="size-4" />
              Drop-off
            </button>
          </div>
        </>
      ) : null}

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={
          <>
            Delete “{dash(pendingDelete?.place?.display_name || pendingDelete?.place?.name)}” stop?
          </>
        }
        description="The stop is removed from the load immediately — this cannot be undone by Cancel."
        confirmLabel="Delete"
        variant="default"
        onConfirm={() => {
          if (pendingDelete) onRemove(pendingDelete.uuid);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
