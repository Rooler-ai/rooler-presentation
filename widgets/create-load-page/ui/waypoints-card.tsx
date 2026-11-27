"use client";

import { memo } from "react";
import { useFormContext, useFormState } from "react-hook-form";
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
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

import type { ManualCreateLoadFormValues } from "@/shared/schemas";
import { Button } from "@/shared/ui/components/button";
import { FormField, FormItem, FormMessage } from "@/shared/ui/components/form";

import type { Waypoint } from "../hooks/use-waypoints-state";
import { WaypointItem } from "./waypoint-item";

export interface WaypointsCardProps {
  waypoints: Waypoint[];
  onAddWaypoint: () => void;
  onToggleWaypoint: (index: number) => void;
  onUpdateWaypoint: (index: number, updated: Partial<Waypoint>) => void;
  onRemoveWaypoint: (index: number) => void;
  onDragEnd: (event: DragEndEvent) => void;
  onAddPlace: (waypointId: string) => void;
}

/**
 * Waypoints block of the create-load page (Figma 2144:175795) — titled card
 * with the "Add Waypoints" action and the sortable waypoint list.
 */
export const WaypointsCard = memo(function WaypointsCard({
  waypoints,
  onAddWaypoint,
  onToggleWaypoint,
  onUpdateWaypoint,
  onRemoveWaypoint,
  onDragEnd,
  onAddPlace,
}: WaypointsCardProps) {
  const { control } = useFormContext<ManualCreateLoadFormValues>();
  const { errors } = useFormState({ control });
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  return (
    <FormField
      control={control}
      name="waypoints"
      render={() => (
        <FormItem className="w-full">
          <div className="w-full overflow-hidden rounded-[14px] border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line p-3">
              <h3 className="text-lg font-semibold leading-6 text-label">Waypoints</h3>
              <Button
                type="button"
                variant="outline"
                onClick={onAddWaypoint}
                className="h-9 rounded-xl px-3 text-primary hover:text-primary"
              >
                Add Waypoints
              </Button>
            </div>

            <div className="p-3">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={onDragEnd}
              >
                <SortableContext
                  items={waypoints.map((w) => w.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="flex flex-col gap-2">
                    {waypoints.map((waypoint, index) => (
                      <WaypointItem
                        key={waypoint.id}
                        waypoint={waypoint}
                        index={index}
                        totalWaypoints={waypoints.length}
                        onToggle={onToggleWaypoint}
                        onUpdate={onUpdateWaypoint}
                        onRemove={onRemoveWaypoint}
                        onAddPlace={onAddPlace}
                        startTimeError={errors.waypoints?.[index]?.scheduled_start_time?.message}
                        endTimeError={errors.waypoints?.[index]?.scheduled_end_time?.message}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            </div>
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  );
});
