import { useCallback, useMemo } from "react";
import {
  useFieldArray,
  useWatch,
  type FieldArrayWithId,
  type UseFormReturn,
} from "react-hook-form";
import type { DragEndEvent } from "@dnd-kit/core";
import type { ManualCreateLoadFormValues } from "@/shared/schemas";

/** UI-specific Waypoint type that includes the stable RHF ID. */
export type Waypoint = FieldArrayWithId<ManualCreateLoadFormValues, "waypoints", "id">;

/** Helper type for a single waypoint data without RHF ID */
type WaypointData = ManualCreateLoadFormValues["waypoints"][number];

/** Helper to create default waypoints that match the Zod schema (no IDs). */
export const createDefaultWaypoints = (): WaypointData[] => [
  {
    place_uuid: null,
    place_label: "",
    type: "pickup" as const,
    scheduled_start_date: "",
    scheduled_start_time: "",
    scheduled_end_date: "",
    scheduled_end_time: "",
    special_instructions: "",
    isOpen: false,
  },
  {
    place_uuid: null,
    place_label: "",
    type: "dropoff" as const,
    scheduled_start_date: "",
    scheduled_start_time: "",
    scheduled_end_date: "",
    scheduled_end_time: "",
    special_instructions: "",
    isOpen: false,
  },
];

export function useWaypointsState(form: UseFormReturn<ManualCreateLoadFormValues>) {
  const { control, setValue, getValues } = form;
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: "waypoints",
  });

  // Values are written with per-key setValue, NOT useFieldArray's update():
  // update() regenerates the field id, which remounts the item and slams every
  // open popover (the datetime calendar) shut on each edit. The trade-off is
  // that `fields` no longer reflects value changes, so render data comes from
  // useWatch merged over the stable ids.
  const watchedWaypoints = useWatch({ control, name: "waypoints" });
  const waypoints = useMemo(
    () => fields.map((field, index) => ({ ...field, ...watchedWaypoints?.[index] }) as Waypoint),
    [fields, watchedWaypoints],
  );

  const handleAddWaypoint = useCallback(() => {
    append({
      place_uuid: null,
      place_label: "",
      type: fields.length === 0 ? "pickup" : "dropoff",
      scheduled_start_date: "",
      scheduled_start_time: "",
      scheduled_end_date: "",
      scheduled_end_time: "",
      special_instructions: "",
      isOpen: true,
    } as WaypointData);
  }, [append, fields.length]);

  const handleRemoveWaypoint = useCallback(
    (index: number) => {
      if (fields.length <= 2) return;
      remove(index);
    },
    [fields.length, remove],
  );

  const toggleWaypointOpen = useCallback(
    (index: number) => {
      setValue(`waypoints.${index}.isOpen`, !getValues(`waypoints.${index}.isOpen`));
    },
    [setValue, getValues],
  );

  const updateWaypoint = useCallback(
    (index: number, updatedWaypoint: Partial<Waypoint>) => {
      const { id: _, ...updateData } = updatedWaypoint;
      for (const key of Object.keys(updateData) as Array<keyof WaypointData>) {
        setValue(`waypoints.${index}.${key}`, updateData[key] as never, {
          shouldValidate: true,
          shouldDirty: true,
        });
      }
    },
    [setValue],
  );

  const updateWaypointById = useCallback(
    (id: string, updatedWaypoint: Partial<Waypoint>) => {
      const index = fields.findIndex((f) => f.id === id);
      if (index !== -1) {
        updateWaypoint(index, updatedWaypoint);
      }
    },
    [fields, updateWaypoint],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;

      if (over && active.id !== over.id) {
        const oldIndex = fields.findIndex((item) => item.id === active.id);
        const newIndex = fields.findIndex((item) => item.id === over.id);
        move(oldIndex, newIndex);
      }
    },
    [fields, move],
  );

  return useMemo(
    () => ({
      waypoints,
      handleAddWaypoint,
      handleRemoveWaypoint,
      toggleWaypointOpen,
      updateWaypoint,
      updateWaypointById,
      handleDragEnd,
    }),
    [
      waypoints,
      handleAddWaypoint,
      handleRemoveWaypoint,
      toggleWaypointOpen,
      updateWaypoint,
      updateWaypointById,
      handleDragEnd,
    ],
  );
}
