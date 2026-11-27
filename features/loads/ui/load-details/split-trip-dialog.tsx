"use client";

import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  splitTripCrewSchema,
  splitTripPointSchema,
  type SplitTripCrewValues,
  type SplitTripPointValues,
} from "@/shared/schemas";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import { TimePicker } from "@/shared/ui/components/time-picker";
import { DateField, EntitySelect } from "@/shared/ui";
import { IconPlus } from "@/shared/ui/icons";
import { CreatePlaceForm } from "@/entities/place";

import type { SplitTripRequest } from "../../api/trip";
import { useSplitTripMutation } from "../../hooks";
import type { Load } from "../../model/types";
import { WaypointCards } from "./waypoint-cards";

const POINT_DEFAULTS: SplitTripPointValues = {
  boundary_waypoint_uuid: "",
  place_uuid: "",
  split_date: "",
  split_time: "",
  appointment: true,
  auto_gross: true,
  driver_gross: "",
};

const CREW_DEFAULTS: SplitTripCrewValues = {
  current_trip_final_status: "completed",
  driver_uuid: null,
  secondary_driver_uuid: null,
  truck_uuid: null,
  trailer_uuid: null,
};

/**
 * Two-step split-trip wizard (DataTruck-style). Step 1: click the stop after
 * which the trip breaks, pick the split location + drop time and the old
 * trip's gross (or Auto). Step 2: the new trip's crew/equipment + the
 * API-required final status of the current trip. Nothing is sent until the
 * final "Split trip".
 */
export function SplitTripDialog({
  load,
  open,
  onOpenChange,
}: {
  load: Load;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const splitMutation = useSplitTripMutation();
  const canSplit = useCan(PERMISSIONS.TRIP_CREATE);
  const [step, setStep] = useState<1 | 2>(1);
  const [createPlaceOpen, setCreatePlaceOpen] = useState(false);

  const pointForm = useForm<SplitTripPointValues>({
    resolver: zodResolver(splitTripPointSchema),
    defaultValues: POINT_DEFAULTS,
  });
  const crewForm = useForm<SplitTripCrewValues>({
    resolver: zodResolver(splitTripCrewSchema),
    defaultValues: CREW_DEFAULTS,
  });

  /* Opened externally (no trigger) — reset on the `open` prop. */
  useEffect(() => {
    if (!open) return;
    setStep(1);
    pointForm.reset(POINT_DEFAULTS);
    crewForm.reset(CREW_DEFAULTS);
  }, [open, pointForm, crewForm]);

  const sortedStops = [...load.waypoints].sort((a, b) => a.order - b.order);
  /* Valid boundaries: nothing BEFORE the last completed stop (that territory
     belongs to already-served legs — possibly a previous trip after an earlier
     split), and not the final stop (splitting after it would leave nothing
     for the new trip). The last completed stop itself IS selectable: "done
     stop 2, broke down en route to 3" splits after 2. */
  const lastCompletedOrder = sortedStops.reduce(
    (max, w) => (w.waypoint_status === "completed" ? Math.max(max, w.order) : max),
    0,
  );
  const boundaryStops = sortedStops.slice(0, -1).filter((w) => w.order >= lastCompletedOrder);
  const ineligibleUuids = new Set(
    sortedStops.filter((w) => !boundaryStops.includes(w)).map((w) => w.uuid),
  );

  const boundaryUuid = useWatch({ control: pointForm.control, name: "boundary_waypoint_uuid" });
  const autoGross = useWatch({ control: pointForm.control, name: "auto_gross" });

  const handleOpenChange = (next: boolean) => {
    if (splitMutation.isPending) return;
    onOpenChange(next);
  };

  const goNext = async () => {
    if (await pointForm.trigger()) setStep(2);
  };

  const submit = crewForm.handleSubmit((crew) => {
    if (!load.trip) return;
    const point = pointForm.getValues();
    const payload: SplitTripRequest = {
      current_trip_final_status: crew.current_trip_final_status,
      split_after_waypoint_uuid: point.boundary_waypoint_uuid,
      split_location: {
        place_uuid: point.place_uuid,
        scheduled_date: point.split_date,
        scheduled_time: point.split_time,
        appointment: point.appointment,
      },
      /* null = keep the backend's mileage-based recompute (Auto calculate). */
      current_trip_gross: point.auto_gross ? null : Number(point.driver_gross),
      new_trip: {
        driver_uuid: crew.driver_uuid,
        secondary_driver_uuid: crew.secondary_driver_uuid,
        truck_uuid: crew.truck_uuid,
        trailer_uuid: crew.trailer_uuid,
      },
    };
    splitMutation.mutate(
      { loadId: load.uuid, tripUuid: load.trip.uuid, payload },
      { onSuccess: () => onOpenChange(false) },
    );
  });

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Split trip</DialogTitle>
          <DialogDescription>
            {step === 1
              ? "Click the stop you want to split after — the freight is dropped at the split location and a new trip continues from there."
              : "Who continues the load. Equipment left empty is inherited automatically."}
          </DialogDescription>
        </DialogHeader>

        {step === 1 ? (
          <Form {...pointForm}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void goNext();
              }}
              /* `min-w-0`: the form is a grid item of `DialogContent`, and a
                 grid item's automatic minimum is its content — three stop
                 cards (245px each) outgrew the dialog and scrolled the whole
                 dialog sideways. Pinned to the dialog's width, the cards row
                 scrolls on its own instead. */
              className="flex min-w-0 flex-col gap-4"
            >
              {/* Boundary stop picker — the page's waypoint cards; ineligible
                  stops (covered legs / the final stop) stay visible, disabled. */}
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-label">
                  Split after stop
                  {load.trip?.internal_id ? (
                    <span className="ml-1.5 font-normal text-label-tertiary">
                      · {load.trip.internal_id}
                    </span>
                  ) : null}
                </span>
                {boundaryStops.length ? (
                  <WaypointCards
                    waypoints={sortedStops}
                    selectedUuid={boundaryUuid || null}
                    disabledUuids={ineligibleUuids}
                    onSelect={(uuid) =>
                      pointForm.setValue("boundary_waypoint_uuid", uuid, {
                        shouldValidate: true,
                      })
                    }
                  />
                ) : (
                  <span className="text-sm text-label-tertiary">
                    The load needs at least two stops to split the trip.
                  </span>
                )}
                {pointForm.formState.errors.boundary_waypoint_uuid ? (
                  <p className="text-sm text-destructive">
                    {pointForm.formState.errors.boundary_waypoint_uuid.message}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-base font-semibold text-label">Location</span>
                <FormField
                  control={pointForm.control}
                  name="appointment"
                  render={({ field }) => (
                    <label className="flex cursor-pointer items-center gap-1.5 text-sm font-medium text-label">
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(checked) => field.onChange(checked === true)}
                        disabled={splitMutation.isPending}
                      />
                      Mark an appointment
                    </label>
                  )}
                />
              </div>

              <FormField
                control={pointForm.control}
                name="place_uuid"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Split location</FormLabel>
                    <div className="flex items-center gap-2">
                      <FormControl>
                        <EntitySelect
                          entityType="place"
                          value={field.value || null}
                          onChange={(uuid) => field.onChange(uuid ?? "")}
                          disabled={splitMutation.isPending}
                          className="min-w-0 flex-1"
                        />
                      </FormControl>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setCreatePlaceOpen(true)}
                        disabled={splitMutation.isPending}
                      >
                        <IconPlus className="mr-1 h-4 w-4" />
                        New location
                      </Button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={pointForm.control}
                  name="split_date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Split drop date</FormLabel>
                      <FormControl>
                        <DateField
                          value={field.value}
                          onChange={field.onChange}
                          disabled={splitMutation.isPending}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={pointForm.control}
                  name="split_time"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Split drop time</FormLabel>
                      <FormControl>
                        {/* 24-hour, like the load's other stop times — the stop this
                            creates is printed "(12:00)" on the trip a moment later. */}
                        <TimePicker
                          value={field.value || null}
                          onChange={field.onChange}
                          placeholder="Select time"
                          hourCycle={24}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
                <FormField
                  control={pointForm.control}
                  name="driver_gross"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Driver gross</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          min="0"
                          placeholder="0.00"
                          value={field.value}
                          onChange={(e) => field.onChange(e.target.value)}
                          disabled={autoGross || splitMutation.isPending}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={pointForm.control}
                  name="auto_gross"
                  render={({ field }) => (
                    <label className="flex h-9 cursor-pointer items-center gap-1.5 text-sm font-medium text-label">
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(checked) => field.onChange(checked === true)}
                        disabled={splitMutation.isPending}
                      />
                      Auto calculate
                    </label>
                  )}
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={splitMutation.isPending}
                >
                  Cancel
                </Button>
                <Button type="submit">Next</Button>
              </div>
            </form>
          </Form>
        ) : (
          <Form {...crewForm}>
            <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
              <FormField
                control={crewForm.control}
                name="current_trip_final_status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Current trip outcome</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full" disabled={splitMutation.isPending}>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="completed">Completed — driver handover</SelectItem>
                        <SelectItem value="cancelled">
                          Cancelled — e.g. equipment failure
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={crewForm.control}
                  name="driver_uuid"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>New driver</FormLabel>
                      <FormControl>
                        <EntitySelect
                          entityType="driver"
                          /* No-contract drivers listed but not selectable. */
                          params={{ requireActiveContract: true }}
                          value={field.value}
                          onChange={(uuid) => field.onChange(uuid ?? null)}
                          disabled={splitMutation.isPending}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={crewForm.control}
                  name="secondary_driver_uuid"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Secondary driver</FormLabel>
                      <FormControl>
                        <EntitySelect
                          entityType="driver"
                          params={{ requireActiveContract: true }}
                          value={field.value}
                          onChange={(uuid) => field.onChange(uuid ?? null)}
                          disabled={splitMutation.isPending}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={crewForm.control}
                  name="truck_uuid"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Truck</FormLabel>
                      <FormControl>
                        <EntitySelect
                          entityType="truck"
                          value={field.value}
                          onChange={(uuid) => field.onChange(uuid ?? null)}
                          disabled={splitMutation.isPending}
                          params={{ allowUnavailable: true }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={crewForm.control}
                  name="trailer_uuid"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Trailer</FormLabel>
                      <FormControl>
                        <EntitySelect
                          entityType="trailer"
                          value={field.value}
                          onChange={(uuid) => field.onChange(uuid ?? null)}
                          disabled={splitMutation.isPending}
                          params={{ allowUnavailable: true }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(1)}
                  disabled={splitMutation.isPending}
                >
                  Back
                </Button>
                {canSplit ? (
                  <Button type="submit" disabled={splitMutation.isPending}>
                    {splitMutation.isPending ? <Spinner className="mr-2 h-4 w-4" /> : null}
                    Split trip
                  </Button>
                ) : null}
              </div>
            </form>
          </Form>
        )}

        {/* Inline place creation — the split point is often a brand-new spot
            (yard, truck stop) that isn't in the places directory yet. */}
        <Dialog open={createPlaceOpen} onOpenChange={setCreatePlaceOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Create New Location</DialogTitle>
              <DialogDescription>Add a new location to your system</DialogDescription>
            </DialogHeader>
            <CreatePlaceForm
              onCancel={() => setCreatePlaceOpen(false)}
              onCreated={(place) => {
                pointForm.setValue("place_uuid", place.uuid, { shouldValidate: true });
                setCreatePlaceOpen(false);
              }}
              className="mt-4"
            />
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}
