"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  useCanSeeRoadAlerts,
  useRoadAlertHazards,
  useRoadAlertsLive,
  type RoadAlertHazard,
  type RoadAlertOwner,
} from "@/entities/road-alert";
import { useScopeKey } from "@/shared/tenancy";
import { useUrlParam } from "@/shared/hooks";
import {
  LOAD_DETAIL_INFO_TAB,
  LOAD_DETAIL_ROAD_ALERTS_TAB,
  LOAD_DETAIL_TAB_PARAM,
  LOAD_DETAIL_TASKS_TAB,
  LOAD_DETAIL_TRIP_TAB,
  isLoadInfoTabParam,
} from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  editLoadFormSchema,
  editTripFormSchema,
  editWaypointsFormSchema,
  type EditLoadFormValues,
  type EditTripFormValues,
  type EditWaypointsFormValues,
} from "@/shared/schemas";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconArrowNarrowLeft, IconEdit02, IconFlag02, IconFuel } from "@/shared/ui/icons";

import {
  hasTripChanges,
  useEditWaypoints,
  useLoadStagesQuery,
  useLoadTaskTotalQuery,
  useSaveLoadDetailsMutation,
  useTripPositionsQuery,
  useTruckCurrentPositionQuery,
  useTripSavedRouteQuery,
  useTripFuelPlanQuery,
  type TripChanges,
} from "../../hooks";
import {
  diffFormValues,
  diffTripValues,
  diffWaypointValues,
  toFormValues,
  toTripFormValues,
  toWaypointRow,
  waypointsAtEditStart,
} from "../../lib/load-details-forms";
import { defaultWaypointFor, tripsOfLoad, waypointsForTrip } from "../../lib/trip-waypoints";
import { useLoadsRealtime, useTripTrackingRealtime } from "../../realtime";
import { driverPosition } from "../../model/driver-position";
import { isLoadFinished, isTripFinished } from "../../model/status-config";
import { toFuelPlanHeader } from "../../model/fuel-plan";
import { FuelPlanProposals } from "./fuel-plan-proposals";
import { FuelPlanTooltip } from "./fuel-plan-tooltip";
import {
  buildTrailLines,
  deadheadDrivenMiles,
  isDeadheadExcursion,
  isDeadheadOngoing,
  trailCost,
} from "../../model/trip-trail";
import type { Load, LoadTrip, Waypoint } from "../../model/types";
import { LockedBadge, NotesActivityTabs, ReportingBoundary } from "@/shared/ui";
import { LoadEditMain } from "./load-edit-main";
import { LoadInformationEditPanel } from "./load-information-edit-panel";
import { LoadInformationPanel } from "./load-information-panel";
import { LoadPreviewButton } from "./load-preview-button";
import { LoadStatusActions } from "./load-status-actions";
import { LoadStatusStepper } from "./load-status-stepper";
import { formatGallons, formatMoneyExact } from "./formatters";
import { toFuelStopPins } from "./fuel-stop-pins";
import { toDriverPin } from "./driver-pin";
import { toSavedRouteLines } from "./route-line";
import { TripMapSection } from "./trip-map-section.lazy";
import type { DriverPin, RoutePreviewLine } from "./trip-map-section";
import { LoadInfoTab } from "./load-info-tab";
import type { LoadTaskScopeOptions } from "./load-task-scope-picker";
import { LoadRoadAlertsTab } from "./load-road-alerts-tab";
import { toRoadAlertPins } from "./road-alert-pins";
import { LoadTasksTab } from "./load-tasks-tab";
import { TripSection } from "./trip-section";
import { TripTabs } from "./trip-tabs";
import { WaypointCards } from "./waypoint-cards";
import { StopLateReason } from "./stop-late-reason";

export interface LoadDetailsPageProps {
  load: Load;
  /** `FilesSection` slot — injected from the app layer (FSD: feature→feature ban). */
  filesSlot: ReactNode;
  /**
   * The Load info tab's Invoice card (`ArLoadInvoiceCard`) — same reason; omit
   * it (or let it render null) to leave the card out.
   */
  invoiceCardSlot?: ReactNode;
  /**
   * Row-end actions for the Driver earnings panel's linehaul rows — composed
   * at the app layer for the same reason the Invoice tab is: correcting a
   * driver's share is an accounting act, and this feature may not import
   * `features/accounting/ap`.
   */
  linehaulActionsSlot?: (ctx: {
    tripUuid: string;
    driverUuid: string;
    isIncluded: boolean;
  }) => ReactNode;
  onBack: () => void;
}

/** Load-details page content per Figma frame 164:18868. */
export function LoadDetailsPage({
  load,
  filesSlot,
  invoiceCardSlot,
  linehaulActionsSlot,
  onBack,
}: LoadDetailsPageProps) {
  // Server-computed pipeline for the header stepper.
  const { data: loadStages } = useLoadStagesQuery(load.uuid);
  const { data: taskCount } = useLoadTaskTotalQuery(load.uuid);

  const waypoints = useMemo(
    () => [...load.waypoints].sort((a, b) => a.order - b.order),
    [load.waypoints],
  );

  const [selectedUuid, setSelectedUuid] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  /* Live-refresh the page on ops WS events (load / trip / waypoint state).
     Paused while editing — a background refetch would rebase `load` under the
     unsaved forms; events missed in the pause flush one invalidation on exit. */
  const scopeKey = useScopeKey();
  useLoadsRealtime(scopeKey, { paused: isEditing });

  /**
   * Frozen by a settled settlement, an invoice sent to a factor, or both. One
   * boolean covers all of them and never says which — deliberately: the load
   * and its stops are frozen either way, so this screen never has to branch.
   * The 409 names the holder when something is attempted anyway.
   *
   * What it does *not* close: payroll. An invoiced load can still be put on a
   * run, and its charge / pay / accessorial lines stay editable — a different
   * write path, and one of the corrections people most often need.
   */
  const isLocked = load.is_locked === true;

  /* RBAC halves of edit mode: load fields + stops are load writes, the trip
     row (crew, miles, gross) is a trip write. Either one opens edit mode; the
     other half goes read-only the same way a lock does. */
  const canUpdateLoad = useCan(PERMISSIONS.LOAD_UPDATE);
  const canUpdateTrip = useCan(PERMISSIONS.TRIP_UPDATE);
  const loadReadOnly = isLocked || !canUpdateLoad;

  /* All trips of the load (BAC-293), oldest → newest — the order the tabs
     read in; a split adds a tab on the post-split refetch. */
  const trips: LoadTrip[] = useMemo(
    () => tripsOfLoad({ trip: load.trip, trips: load.trips }),
    [load.trips, load.trip],
  );

  /* What a task can be pinned to on the Tasks tab: these trips, in the pills'
     order, and every stop under its trip (an unstamped one is the current
     trip's, as `waypointsForTrip` reads it). */
  const taskScopeOptions = useMemo<LoadTaskScopeOptions>(
    () => ({
      trips: trips.map((trip) => ({ uuid: trip.uuid, internalId: trip.internal_id })),
      stops: waypoints.map((waypoint) => {
        const where = [waypoint.place?.city, waypoint.place?.state].filter(Boolean).join(", ");
        return {
          uuid: waypoint.uuid,
          type: waypoint.type,
          order: waypoint.order,
          tripUuid: waypoint.trip_uuid ?? load.trip?.uuid ?? null,
          place: [waypoint.place?.name, where].filter(Boolean).join(" · ") || null,
        };
      }),
    }),
    [trips, waypoints, load.trip?.uuid],
  );

  const [selectedTripUuid, setSelectedTripUuid] = useState<string | null>(null);
  /* The tab row switches between the trips and the whole load's Load info; that
     pill is not a trip, so it lives in the URL rather than as a sentinel uuid.
     In the URL because every invoice mention in the app (the AR batch-loads
     table, the rail on this very page, an old `?ar_batch_load=` bookmark)
     deep-links to its Invoice card — there is no invoice detail page of our own. */
  /* Native history: nothing on the server reads `?tab=`, and a router replace
     would fetch the route's RSC payload on every tab click. */
  const [rawTabParam, setTabParam] = useUrlParam(LOAD_DETAIL_TAB_PARAM, {
    method: "replace",
    native: true,
  });
  /* Road alerts (the driver app's navigator warnings on this load) need
     `tracking_position:read`: without it the pill is not there and
     `?tab=road-alerts` — a link from a colleague who has it — reads as a bare
     URL, so the page opens on its default tab instead of an empty one. */
  const canSeeAlerts = useCanSeeRoadAlerts();
  const tabParam =
    rawTabParam === LOAD_DETAIL_ROAD_ALERTS_TAB && !canSeeAlerts ? null : rawTabParam;
  /* One read, one live subscription and ONE `useRoadAlertHazards` for the
     page: the tab, the pill's badge and the map's pins are handed the same
     hazards, clock and `isActive` from here. A second call of the hook would
     share the request but not the clock or the grouping, and the badge and the
     open tab would disagree about a hazard at the edge of its window. */
  const roadAlertOwner = useMemo<RoadAlertOwner>(
    () => ({ type: "load", uuid: load.uuid }),
    [load.uuid],
  );
  const loadFinished = isLoadFinished(load.effective_status || load.status);
  /* A finished load raises no new alerts — its history is the list alone. */
  useRoadAlertsLive(roadAlertOwner, { enabled: !loadFinished });
  /* A hazard is no longer "ahead" once its drive is over, whatever its last
     row says: the phone often never sends PASSED for the last hazards before
     the destination or a hand-off. Asked per trip — an earlier leg of a split
     load is finished while the load is not, and a later one has not started. */
  const finishedTripUuids = useMemo(
    () =>
      new Set(
        trips
          .filter((trip) => loadFinished || isTripFinished(trip.trip_status))
          .map((trip) => trip.uuid),
      ),
    [trips, loadFinished],
  );
  const isRoadAlertEnded = useCallback(
    (hazard: RoadAlertHazard) => loadFinished || finishedTripUuids.has(hazard.tripUuid),
    [loadFinished, finishedTripUuids],
  );
  const {
    activeCriticalCount: criticalAlertsAhead,
    hazards: roadAlertHazards,
    isActive: isRoadAlertAhead,
    now: roadAlertsNow,
    isLoading: roadAlertsLoading,
    isError: roadAlertsError,
    refetch: refetchRoadAlerts,
  } = useRoadAlertHazards(roadAlertOwner, { isEnded: isRoadAlertEnded });
  /* The trip a bare URL opens on — the load's current one. */
  const defaultTrip = trips.find((trip) => trip.uuid === load.trip?.uuid) ?? trips[0] ?? null;
  const selectedTrip = trips.find((trip) => trip.uuid === selectedTripUuid) ?? defaultTrip;
  /* Which tab a bare URL opens: the trip while there is a live one to work —
     a dispatcher lands on what needs doing — and Load info once the load is
     done (or has no trip yet), where the facts and the invoice are what is
     left to look at. An explicit `?tab=` always wins. Asked of the DEFAULT
     trip, never the selected one: a missing `?tab=` means "the default", so
     the default must not move when a pill switches trips — otherwise picking
     a finished trip 1 from a live trip 2 writes a bare URL (trip is the
     default there) that trip 1 then reads as Load info. */
  const infoIsDefault =
    !defaultTrip ||
    isLoadFinished(load.effective_status || load.status) ||
    isTripFinished(defaultTrip.trip_status);
  /* A load with no trip has no trip tab to open: `?tab=trip` (an old link, or
     the one edit mode writes) reads as Load info there, and only Tasks can take
     the screen from it. */
  const infoTabOpen =
    tabParam === LOAD_DETAIL_TRIP_TAB
      ? !defaultTrip
      : isLoadInfoTabParam(tabParam) || (tabParam === null && (infoIsDefault || !defaultTrip));
  const closeInfoTab = () => {
    if (!defaultTrip) return;
    const next = infoIsDefault ? LOAD_DETAIL_TRIP_TAB : null;
    if (tabParam !== next) setTabParam(next);
  };
  const openInfoTab = () => {
    const next = infoIsDefault ? null : LOAD_DETAIL_INFO_TAB;
    if (tabParam !== next) setTabParam(next);
  };
  /* Tasks is never the default, so it is always spelled out in the URL; any
     other pill (and `closeInfoTab`) rewrites the param and leaves it. */
  const tasksTabOpen = tabParam === LOAD_DETAIL_TASKS_TAB;
  const openTasksTab = () => {
    if (!tasksTabOpen) setTabParam(LOAD_DETAIL_TASKS_TAB);
  };
  /* Like Tasks: never the default, always spelled out. */
  const alertsTabOpen = tabParam === LOAD_DETAIL_ROAD_ALERTS_TAB;
  const openAlertsTab = () => {
    if (!alertsTabOpen) setTabParam(LOAD_DETAIL_ROAD_ALERTS_TAB);
  };

  // The backend-saved route line (BAC-310). Null geometry (never routed,
  // pre-ship trip, provider hiccup) → empty list → the map falls back to
  // client-side Directions segments.
  const { data: savedRoute } = useTripSavedRouteQuery(selectedTrip?.uuid ?? null);

  const savedRouteLines = useMemo<RoutePreviewLine[]>(
    () => toSavedRouteLines(savedRoute?.geometry),
    [savedRoute],
  );

  /* The trip's live fuel plan — the stations the driver is working to now,
     which a re-plan during the trip (missed stop, low fuel, reroute) can
     change — plus the re-plans waiting for a dispatcher in `suggest` mode.
     `active: null` = the trip is not fuel-planned; an active plan with zero
     stops = enough fuel for the rest of the trip. */
  const { data: fuelPlan } = useTripFuelPlanQuery(selectedTrip?.uuid ?? null);
  const activeFuelPlan = fuelPlan?.active ?? null;
  const proposedFuelPlans = fuelPlan?.proposed ?? [];
  const fuelStopPins = useMemo(() => toFuelStopPins(activeFuelPlan?.stops), [activeFuelPlan]);
  /* The selected trip's road alerts as map pins — the same hazards the Road
     alerts tab lists (one read, one live subscription; empty without
     `tracking_position:read`, where the read never starts). */
  const shownTripUuid = selectedTrip?.uuid ?? null;
  const roadAlertPins = useMemo(
    () =>
      toRoadAlertPins(canSeeAlerts ? roadAlertHazards : [], {
        tripUuid: shownTripUuid,
        now: roadAlertsNow,
        isActive: isRoadAlertAhead,
      }),
    [canSeeAlerts, roadAlertHazards, shownTripUuid, roadAlertsNow, isRoadAlertAhead],
  );
  /* The re-plan whose stops are drawn on the map. Cleared when it leaves
     `proposed[]` (approved, rejected, superseded) — its pins would otherwise
     outlive the decision. */
  const [previewedPlanUuid, setPreviewedPlanUuid] = useState<string | null>(null);
  const previewedPlan =
    proposedFuelPlans.find((plan) => plan.fuel_plan_uuid === previewedPlanUuid) ?? null;
  const proposedStopPins = useMemo(() => toFuelStopPins(previewedPlan?.stops), [previewedPlan]);

  /* The plan's own header — mode, mpg, tank, arrival estimate, why it was
     made and where on the line it starts. Plan-level fields now, not stamped
     onto row 0, so a zero-stop plan has a header too. */
  const fuelPlanHeader = useMemo(
    () => (activeFuelPlan ? toFuelPlanHeader(activeFuelPlan) : null),
    [activeFuelPlan],
  );

  /* Where the truck actually drove (`docs/guides/load-map-layers.md`) — phone GPS
     and ELD pings merged by the backend, each point naming its source. A trip
     with no fixes from either comes back `fix_count: 0`; not an error, so
     nothing here special-cases it. */
  const { data: positions } = useTripPositionsQuery(selectedTrip?.uuid ?? null);
  /* A finished load has no live truck to show. Whatever the ELD says now is
     where that truck went NEXT — a different job — so this is not stale data on
     the page, it is another load's whereabouts under this one's name. The trail
     stays: where the truck drove for THIS load is history, and history is what
     a closed load is for. */
  /* Asked of the load AND of the selected trip. The load answers "this job is
     over"; the trip answers "this leg is over", which on a relay load can be
     true while the load is still running. Either one means the truck on screen
     is no longer this leg's truck. */
  const isFinished =
    isLoadFinished(load.effective_status || load.status) ||
    isTripFinished(selectedTrip?.trip_status);

  /* The backend's own answer to "where is this truck", which the embedded trip
     snapshot cannot give: it merges both feeds under the driver's tracking
     preference and, unlike `TripTruck`, carries a heading — so an ELD-only
     trip gets a pointed arrow instead of a directionless dot. Not requested at
     all once the load is closed: nothing would render it. */
  const { data: currentPosition } = useTruckCurrentPositionQuery(
    isFinished ? null : (selectedTrip?.truck?.uuid ?? null),
  );
  const [focusedExcursion, setFocusedExcursion] = useState<number | null>(null);

  /* Live fixes append onto the cached trail; a reroute makes the drawn planned
     line stale and refetches it. Matched on driver — the events key on
     `trip_route_uuid`, which no endpoint here returns (see the hook). */
  const tripDriverUuids = useMemo(
    () => (selectedTrip?.drivers ?? []).map((driver) => driver.uuid),
    [selectedTrip],
  );
  /* Silenced on a finished leg, for the same reason the pin and the pill are.
     The handler matches fixes on `driver_uuid` alone — the event's only other
     id is `trip_route_uuid`, which nothing on this page returns — and that
     match holds only while "a driver runs one trip at a time" is true of THIS
     trip. Once the leg is closed the driver is on somebody else's freight, and
     every fix they publish would be appended to this trail: a line drawn from
     the delivery point to wherever they are now, with the camera widening to
     frame it. */
  useTripTrackingRealtime({
    scopeKey,
    tripUuid: isFinished ? null : (selectedTrip?.uuid ?? null),
    driverUuids: tripDriverUuids,
  });

  const trailPoints = useMemo(() => positions?.points ?? [], [positions]);
  /* Confirmed excursions, minus the ones recorded on the empty leg. Those were
     judged against a line the truck had not joined yet, which is why the trail
     draws that stretch grey — a red price pinned on top of it would be the map
     contradicting itself. The backend stopped flagging the drive to pickup
     (2026-10-12), so this only still bites on trips recorded before that —
     older ELD trips especially. Drops out once the backend puts `leg` on the
     segment (plan T11b). */
  const excursions = useMemo(
    () =>
      (positions?.off_route_segments ?? []).filter(
        (segment) => !isDeadheadExcursion(segment, positions?.points ?? []),
      ),
    [positions],
  );
  const trail = useMemo(() => buildTrailLines(trailPoints), [trailPoints]);

  /* Where the driver actually is, pinned on the map (Figma 2926:75196). The
     two feeds that could answer are both already on this page — the phone-GPS
     trail above and the truck's telematics snapshot — and `driverPosition`
     picks the fresher, so the pin never contradicts the Speed card fed by the
     same snapshot. The age is read when the position changes, the same rule
     the Speed card follows: a reading does not silently become fresh, it only
     ages across the 15-minute line, and every new fix re-runs this anyway. */
  const driverPin = useMemo<DriverPin | null>(() => {
    if (isFinished) return null;
    const position = driverPosition(trailPoints, selectedTrip?.truck, currentPosition);
    return position ? toDriverPin(position, selectedTrip) : null;
  }, [trailPoints, selectedTrip, currentPosition, isFinished]);
  /* Priced against the SAVED line, not the per-leg Mapbox fallback: the
     fallback is a fresh Directions call, so measuring a detour against it
     would be comparing the truck to a route it was never dispatched on. */
  const plannedLine = savedRouteLines[0]?.geometry.coordinates ?? null;
  const excursionCosts = useMemo(
    () => trailCost(excursions, trailPoints, plannedLine),
    [excursions, trailPoints, plannedLine],
  );
  /* A different trip tab is a different trail — drop the pinned excursion
     rather than pointing the map at an index that no longer exists. */
  useEffect(() => {
    setFocusedExcursion(null);
    setPreviewedPlanUuid(null);
  }, [selectedTrip?.uuid]);

  const loadForm = useForm<EditLoadFormValues>({
    resolver: zodResolver(editLoadFormSchema),
    defaultValues: toFormValues(load),
  });
  /* The trip form is bound to the SELECTED tab; switching tabs mid-edit
     stashes the tab's values here so nothing typed is lost, and Save submits
     every stashed trip that actually changed. */
  const stagedTripValues = useRef(new Map<string, EditTripFormValues>());
  const tripForm = useForm<EditTripFormValues>({
    resolver: zodResolver(editTripFormSchema),
    defaultValues: toTripFormValues(selectedTrip),
  });
  const waypointsEdit = useEditWaypoints(load.uuid, waypoints);
  const { orderedWaypoints } = waypointsEdit;
  const waypointsForm = useForm<EditWaypointsFormValues>({
    resolver: zodResolver(editWaypointsFormSchema),
    defaultValues: { waypoints: orderedWaypoints.map(toWaypointRow) },
  });
  const saveMutation = useSaveLoadDetailsMutation();

  /* Structural ops (reorder/add/delete) apply immediately and refresh the
     list; re-seed the form rows to match while keeping in-progress edits. */
  useEffect(() => {
    if (!isEditing) return;
    const byUuid = new Map(waypointsForm.getValues().waypoints.map((row) => [row.uuid, row]));
    waypointsForm.reset({
      waypoints: orderedWaypoints.map((w) => byUuid.get(w.uuid) ?? toWaypointRow(w)),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderedWaypoints]);

  /* The load as it was when Edit was pressed — what Save diffs the forms
     against. The forms are seeded from that moment and are not re-seeded when
     `load` is refetched mid-edit (adding or deleting a stop, a reconnect), so a
     diff against the newer `load` would send other people's changes back as
     the user's own and undo them. */
  const editBase = useRef<{ load: Load; trips: LoadTrip[]; waypoints: Waypoint[] } | null>(null);

  const resetForms = () => {
    loadForm.reset(toFormValues(load));
    stagedTripValues.current.clear();
    tripForm.reset(toTripFormValues(selectedTrip));
    waypointsForm.reset({ waypoints: waypoints.map(toWaypointRow) });
    waypointsEdit.clearDrafts();
    waypointsEdit.clearOrder();
  };

  /* Edit mode keeps the trip tabs: whichever tab is open stays open, and
     each tab edits its own trip row + its own stops. */
  const startEditing = () => {
    resetForms();
    editBase.current = { load, trips, waypoints };
    /* Edit mode has no Load info tab — drop back to the trip so Save never
       submits against a screen the user cannot see. A load without a trip has
       nowhere to drop to and comes back to Load info (`closeInfoTab` is a no-op). */
    closeInfoTab();
    setIsEditing(true);
  };

  const selectTrip = (uuid: string) => {
    closeInfoTab();
    if (isEditing && selectedTrip && uuid !== selectedTrip.uuid) {
      stagedTripValues.current.set(selectedTrip.uuid, tripForm.getValues());
      const next = trips.find((trip) => trip.uuid === uuid) ?? null;
      tripForm.reset(stagedTripValues.current.get(uuid) ?? toTripFormValues(next));
    }
    setSelectedTripUuid(uuid);
  };

  const cancelEditing = () => {
    resetForms();
    setIsEditing(false);
  };

  const submitEdit = async () => {
    const loadValid = await loadForm.trigger();
    const tripValid = selectedTrip ? await tripForm.trigger() : true;
    const waypointsValid = await waypointsForm.trigger();
    if (!loadValid || !tripValid || !waypointsValid) return;

    /* The open tab was just validated; stash it so every edited trip lives in
       the map, then re-check the tabs edited earlier — on a failure, jump to
       the offending tab with its errors showing instead of saving around it. */
    if (selectedTrip) stagedTripValues.current.set(selectedTrip.uuid, tripForm.getValues());
    for (const trip of trips) {
      if (trip.uuid === selectedTrip?.uuid) continue;
      const staged = stagedTripValues.current.get(trip.uuid);
      if (!staged || editTripFormSchema.safeParse(staged).success) continue;
      setSelectedTripUuid(trip.uuid);
      tripForm.reset(staged);
      await tripForm.trigger();
      return;
    }

    const base = editBase.current ?? { load, trips, waypoints };
    const values = loadForm.getValues();
    const loadData = diffFormValues(base.load, values);
    const tripChangesList: TripChanges[] = [];
    for (const trip of trips) {
      const staged = stagedTripValues.current.get(trip.uuid);
      if (!staged) continue;
      const baseTrip = base.trips.find((candidate) => candidate.uuid === trip.uuid) ?? trip;
      const diff = diffTripValues(baseTrip, staged);
      if (hasTripChanges(diff)) tripChangesList.push(diff);
    }
    const waypointPatches = diffWaypointValues(
      waypointsAtEditStart(waypoints, base.waypoints),
      orderedWaypoints,
      waypointsForm.getValues(),
    );
    const statusChange =
      values.status && values.status !== load.effective_status ? values.status : null;

    if (
      !Object.keys(loadData).length &&
      !tripChangesList.length &&
      !waypointPatches.length &&
      !statusChange
    ) {
      setIsEditing(false);
      return;
    }
    saveMutation.mutate(
      {
        loadId: load.uuid,
        loadData,
        trips: tripChangesList,
        waypoints: waypointPatches,
        status: statusChange,
      },
      {
        onSuccess: () => {
          waypointsEdit.clearOrder();
          setIsEditing(false);
        },
      },
    );
  };

  /* Stops scoped to the SELECTED trip tab — same rule the dispatch dialog's
     map uses, so the two can never disagree about which stops are this trip's. */
  const tripWaypoints = useMemo(
    () => waypointsForTrip(orderedWaypoints, selectedTrip?.uuid, load.trip?.uuid),
    [orderedWaypoints, selectedTrip?.uuid, load.trip?.uuid],
  );

  /* Nothing clicked yet → the stop the driver is heading to (or the last one
     of a finished route), never a completed first pickup. */
  const selectedWaypoint =
    tripWaypoints.find((w) => w.uuid === selectedUuid) ??
    defaultWaypointFor(tripWaypoints, load.current_waypoint_uuid);

  const tripTabs = (
    <TripTabs
      trips={trips}
      selectedUuid={selectedTrip?.uuid ?? null}
      onSelect={selectTrip}
      infoSelected={infoTabOpen}
      onSelectInfo={openInfoTab}
      tasksSelected={tasksTabOpen}
      onSelectTasks={openTasksTab}
      tasksCount={taskCount}
      alertsSelected={alertsTabOpen}
      onSelectAlerts={canSeeAlerts ? openAlertsTab : undefined}
      alertsCount={criticalAlertsAhead}
    />
  );

  const mapAndWaypoints = (
    <>
      {/* The map is a framed card without a title of its own (Figma 4537:62740):
          the trip's status readout sits over the top-left of the tiles and
          the fuel-plan totals, when there are any, over the top-right. */}
      <div className="relative overflow-hidden rounded-xl border border-line">
        {/* Top-right column, below the map / satellite switch: the live
            plan's pill, then any re-plans waiting for a decision. Inert
            around its children so the map stays grabbable between them. */}
        <div className="pointer-events-none absolute top-12 right-2 z-10 flex flex-col items-end gap-1.5">
          {activeFuelPlan ? (
            /* The pill's numbers are the live plan's totals; hovering says how
               that plan was computed and why. Not a live recompute — the plan
               carries its own header, so this is a fact rather than a fresh
               guess, and it stays on a finished load. */
            <FuelPlanTooltip header={fuelPlanHeader}>
              <span className="pointer-events-auto flex items-center gap-2 rounded-[10px] border border-line bg-surface px-3 py-2 text-xs leading-4 font-medium text-label-secondary shadow-sm">
                <IconFuel className="size-3.5" />
                {activeFuelPlan.stops_count === 0
                  ? "No fuel stop needed"
                  : `${activeFuelPlan.stops_count} fuel ${
                      activeFuelPlan.stops_count === 1 ? "stop" : "stops"
                    } • ${formatGallons(activeFuelPlan.total_gallons)} • ${formatMoneyExact(
                      activeFuelPlan.total_cost,
                    )}`}
              </span>
            </FuelPlanTooltip>
          ) : null}
          {selectedTrip ? (
            <FuelPlanProposals
              tripUuid={selectedTrip.uuid}
              proposals={proposedFuelPlans}
              activeRouteUuid={activeFuelPlan?.trip_route_uuid ?? null}
              previewedUuid={previewedPlan?.fuel_plan_uuid ?? null}
              onPreviewChange={setPreviewedPlanUuid}
            />
          ) : null}
        </div>
        <TripMapSection
          frameless
          waypoints={tripWaypoints}
          selectedWaypoint={selectedWaypoint}
          onSelectWaypoint={setSelectedUuid}
          routeLines={savedRouteLines}
          fuelStops={fuelStopPins}
          proposedFuelStops={proposedStopPins}
          roadAlerts={roadAlertPins}
          driver={driverPin}
          provider={savedRoute?.provider}
          /* Hidden on a closed load for the same reason as the truck pin: speed
             is the truck's *now* and it is on another job, while an ETA to a
             stop that was reached (or never will be) is not a prediction at
             all. */
          status={
            selectedTrip && !isFinished
              ? {
                  /* BAC-338 landed these on the embedded truck, so the card
                     costs no extra request — the same snapshot already carries
                     `current_lat` / `motion_state`. It is **km/h**, not the mph
                     we asked for; the card converts (BAC-338). */
                  speedKph: selectedTrip.truck?.speed_kph ?? null,
                  positionAt: selectedTrip.truck?.position_at ?? null,
                  milesLeft: selectedWaypoint?.miles_left ?? null,
                  eta: selectedWaypoint?.eta ?? null,
                }
              : null
          }
          trail={trail}
          excursions={excursions}
          excursionCosts={excursionCosts}
          focusedExcursion={focusedExcursion}
          onSelectExcursion={setFocusedExcursion}
        />
      </div>
      <div className="mt-2">
        <WaypointCards
          variant="row"
          waypoints={tripWaypoints}
          selectedUuid={selectedWaypoint?.uuid ?? null}
          onSelect={setSelectedUuid}
        />
      </div>
      {selectedWaypoint ? (
        <div className="mt-1">
          <StopLateReason loadId={load.uuid} waypoint={selectedWaypoint} />
        </div>
      ) : null}
    </>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-surface">
      {/* A stable gutter: a short tab (Load info, Tasks) fits the screen and a
          long one (Trip, Road alerts) scrolls, so where the scrollbar takes
          room, it came and went on every switch and the whole page — the pills
          under the pointer included — jumped sideways by its width.
          A size container, so the tab area below can be as tall as this
          viewport (`100cqh`, see there). */}
      <div className="min-h-0 flex-1 overflow-y-auto [container-type:size] [scrollbar-gutter:stable]">
        <header className="flex items-center justify-between border-b border-line px-4 py-[9px]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              aria-label="Go back"
              className="text-label hover:text-label-secondary"
            >
              <IconArrowNarrowLeft className="h-6 w-6" />
            </button>
            <span className="text-[20px] leading-8 font-medium text-label">Load</span>
            <span className="flex h-[34px] items-center rounded-[10px] border border-line bg-surface px-3 text-sm font-semibold text-primary">
              {load.load_number}
            </span>
            {/* A plain label, deliberately inert — no chevron, no hover, not
                focusable. It states that the load is frozen and stops there.
                Everything the old popover could do is reachable on its own:
                "Remove hold" lives in the status actions with its own confirm,
                and the invoice line has its own tab. The same non-interactive
                chip the settlement detail page renders. */}
            {isLocked ? <LockedBadge /> : null}
            {/* Hold chip (Figma 2917:73981) — straight off the load's `on_hold`
                flag, same chip shell as the load-number pill. Sits after
                Locked: a lock is the harder constraint, so it reads first when
                both apply.

                The chip carries the reason rather than the word "Hold" — the
                flag glyph already says *that* it is parked, so the label is
                free to say *why*. A reason is free text and can run long, so it
                truncates with the full sentence on hover; "Hold" is only the
                fallback for a load parked before the field existed (the API
                allows a null reason). */}
            {load.on_hold ? (
              <span
                title={load.hold_reason?.trim() || "Hold"}
                className="flex h-[34px] shrink-0 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-xs font-semibold text-accent-orange"
              >
                <IconFlag02 className="size-4 shrink-0" aria-hidden />
                <span className="max-w-[220px] truncate">{load.hold_reason?.trim() || "Hold"}</span>
              </span>
            ) : null}
          </div>
          {isEditing ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={cancelEditing}
                disabled={saveMutation.isPending}
                className="flex h-9 items-center rounded-[10px] border border-line bg-surface px-3 text-sm font-medium text-label hover:bg-surface-secondary disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void submitEdit()}
                disabled={saveMutation.isPending}
                className="flex h-9 items-center gap-1.5 rounded-[10px] bg-primary px-3 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
              >
                {saveMutation.isPending ? <Spinner className="h-4 w-4" /> : null}
                Save
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {/* Figma 3800:74094 — Preview, Edit load, the one forward status
                  step, then ⋮. */}
              <LoadPreviewButton load={load} />

              {/* Edit stays available on a frozen load — the trip row inside it
                  (crew, miles, gross) survives an invoice lock, and that is a
                  correction people genuinely need on an invoiced load. The
                  frozen halves go read-only instead: load fields and status in
                  the sidebar, the stops editor in the main column. */}
              {canUpdateLoad || canUpdateTrip ? (
                <button
                  type="button"
                  onClick={startEditing}
                  className="flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-sm font-medium text-label hover:bg-surface-secondary disabled:opacity-50"
                >
                  <IconEdit02 className="h-4 w-4" />
                  Edit load
                </button>
              ) : null}

              {/* One forward status step + ⋮ with cancel (all confirmed). */}
              <LoadStatusActions load={load} locked={isLocked} />
            </div>
          )}
        </header>

        {/* Panels are separated by 4px `bg-surface-secondary` gutters (Figma
            489:16138); 1px `border-line` rules are only used *inside* a panel. */}
        <div className="flex flex-col gap-1 bg-surface-secondary pt-1 xl:flex-row">
          {isEditing ? (
            <>
              {/* Edit mode (Figma 489:18210): map/tapcard/driver-grid/earnings
                  and the status stepper are hidden; stops become vertical
                  editable cards. The trip tabs stay: each tab edits its own
                  trip row and its own stops. */}
              <LoadEditMain
                trips={trips}
                trip={selectedTrip}
                onSelectTrip={selectTrip}
                tripForm={tripForm}
                waypointsForm={waypointsForm}
                waypoints={tripWaypoints}
                waypointsEdit={waypointsEdit}
                /* A created stop is appended to the END of the load, i.e. the
                   current trip's segment — so adding is offered there only. */
                allowAddStops={!load.trip || selectedTrip?.uuid === load.trip.uuid}
                isSaving={saveMutation.isPending}
                locked={loadReadOnly}
                tripReadOnly={!canUpdateTrip}
              />

              <aside className="w-full shrink-0 bg-surface xl:w-[401px]">
                <Form {...loadForm}>
                  <LoadInformationEditPanel
                    form={loadForm}
                    filesSlot={filesSlot}
                    locked={loadReadOnly}
                    companyUuid={load.company?.uuid ?? null}
                  />
                </Form>
              </aside>
            </>
          ) : (
            <>
              <main className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="bg-surface px-[65px] py-6">
                  <LoadStatusStepper stages={loadStages} />
                </div>

                {/* The trip view lays itself out as islands on the grey (see
                    `TripSection`), so the tabs row travels into it; Load info
                    stacks its own islands under a tabs island; the no-trip
                    view is one white block under the same tabs. */}
                {/* At least one viewport tall, whatever the tab holds: the
                    pills can then always be scrolled up to the top edge, so a
                    page scrolled a little keeps its position when a short tab
                    (Tasks, Load info) replaces a long one — otherwise the
                    scroll snapped back to zero and the pills jumped down from
                    under the pointer. */}
                <div className="flex min-h-[100cqh] flex-1 flex-col gap-1">
                  {tasksTabOpen ? (
                    <div className="flex flex-1 flex-col gap-1">
                      <div className="bg-surface">{tripTabs}</div>
                      <ReportingBoundary name="load-tasks">
                        <LoadTasksTab
                          loadUuid={load.uuid}
                          canEdit={canUpdateLoad}
                          scopeOptions={taskScopeOptions}
                          companyUuid={load.company?.uuid ?? null}
                        />
                      </ReportingBoundary>
                    </div>
                  ) : alertsTabOpen ? (
                    <div className="flex flex-1 flex-col gap-1">
                      <div className="bg-surface">{tripTabs}</div>
                      <ReportingBoundary name="load-road-alerts">
                        <LoadRoadAlertsTab
                          hazards={roadAlertHazards}
                          now={roadAlertsNow}
                          isActive={isRoadAlertAhead}
                          isLoading={roadAlertsLoading}
                          isError={roadAlertsError}
                          onRetry={() => void refetchRoadAlerts()}
                          trips={trips}
                          fallbackTruckUuid={selectedTrip?.truck?.uuid ?? null}
                        />
                      </ReportingBoundary>
                    </div>
                  ) : infoTabOpen ? (
                    <div className="flex flex-1 flex-col gap-1">
                      <div className="bg-surface">{tripTabs}</div>
                      <LoadInfoTab
                        load={load}
                        trips={trips}
                        routeProvider={savedRoute?.provider}
                        invoiceCardSlot={invoiceCardSlot}
                      />
                    </div>
                  ) : selectedTrip ? (
                    <TripSection
                      deadheadDrivenMiles={deadheadDrivenMiles(positions?.deadhead)}
                      deadheadOngoing={isDeadheadOngoing(positions?.deadhead)}
                      load={load}
                      trip={selectedTrip}
                      tabs={tripTabs}
                      mapAndWaypoints={mapAndWaypoints}
                      linehaulActionsSlot={linehaulActionsSlot}
                    />
                  ) : (
                    /* Unreachable: without a trip the Load info tab is open. */
                    <div className="flex-1 bg-surface">{tripTabs}</div>
                  )}
                </div>
              </main>

              {/* The rail is two islands like the main column: the load's card
                  (or the route thumbnail), then Files / Activity / Notes. */}
              <aside className="flex w-full shrink-0 flex-col gap-1 xl:w-[401px]">
                {infoTabOpen ? (
                  /* Load info already states the load's facts in its cards, so
                     the rail's top slot shows the route instead (Figma
                     2920:74189): the whole load's stops on one small canvas. */
                  <section className="bg-surface px-4 py-3">
                    <div className="overflow-hidden rounded-xl border border-line">
                      <TripMapSection
                        compact
                        frameless
                        waypoints={waypoints}
                        selectedWaypoint={null}
                        routeLines={savedRouteLines}
                        driver={driverPin}
                      />
                    </div>
                  </section>
                ) : (
                  <div className="bg-surface">
                    <LoadInformationPanel load={load} />
                  </div>
                )}
                <NotesActivityTabs
                  ownerUuid={load.uuid}
                  ownerType="loads"
                  filesSlot={filesSlot}
                  className="flex-1 bg-surface px-4 py-3"
                />
              </aside>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
