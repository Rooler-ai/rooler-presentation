"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { DispatchMethod } from "@/shared/api/generated/models";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { SegmentedControl } from "@/shared/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Spinner } from "@/shared/ui/components/spinner";
import { Switch } from "@/shared/ui/components/switch";
import { IconFuel, IconMarkerPin01, IconSend01 } from "@/shared/ui/icons";

import {
  useDispatchPreviewQuery,
  useDispatchTripMutation,
  useTelegramAttributesQuery,
  useTripFuelPlanQuery,
  useTripPositionsQuery,
  useTripSavedRouteQuery,
  useTruckCurrentPositionQuery,
} from "../../hooks";
import { waypointsForTrip } from "../../lib/trip-waypoints";
import { driverPosition } from "../../model/driver-position";
import { isLoadFinished, isTripFinished } from "../../model/status-config";
import type { Load, LoadTrip } from "../../model/types";
import { DispatchMessagePreview } from "./dispatch-message-preview";
import { toDriverPin } from "./driver-pin";
import { toFuelStopPins } from "./fuel-stop-pins";
import { toSavedRouteLines } from "./route-line";
import { TripMapSection } from "./trip-map-section.lazy";

/**
 * The "let the backend pick" option of the Telegram chat picker. With no
 * `attribute_uuid` the backend sends from the one chat linked to the primary
 * driver in the caller's Telegram account, and answers 400 with a sentence
 * when several are linked — so the picker stays visible and the user can name
 * one then.
 */
const AUTO_CHAT = "__auto__";

const METHOD_OPTIONS = [
  { value: DispatchMethod.mobile, label: "Mobile push" },
  { value: DispatchMethod.telegram, label: "Telegram" },
  { value: DispatchMethod.email, label: "Email" },
];

/** One switch row of the "what goes with it" block at the foot of the dialog. */
function ExtraToggle({
  icon,
  title,
  hint,
  checked,
  onCheckedChange,
  disabled,
}: {
  icon: ReactNode;
  title: string;
  hint: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5">
      {icon}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-medium text-label">{title}</span>
        <span className="text-xs text-label-tertiary">{hint}</span>
      </span>
      <Switch
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-label={title}
        disabled={disabled}
      />
    </label>
  );
}

interface DispatchTripDialogProps {
  /** The load the trip runs — its number for the copy, its stops for the map. */
  load: Load;
  trip: LoadTrip;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Send the trip to its driver(s) — `POST /trips/{uuid}/dispatch`. Three
 * channels behind one endpoint: mobile push (Novu), Telegram (the dispatcher's
 * own session, so the sending chat must be picked), email (the dispatcher's
 * connected mailbox, platform sender as fallback). The preview shown for
 * Telegram/email is the exact render that channel will send; Mobile push
 * carries none of that rendered text (its own payload instead), so the
 * preview is hidden while push is the selected channel rather than shown and
 * ignored.
 *
 * Opened twice over a trip's life: to dispatch it, and — from the "Dispatched"
 * marker — to send it again when the first message didn't land (driver missed
 * the push, wrong Telegram chat, stops edited since). The second case is the
 * same request with the same body; only the copy changes, so the dispatcher is
 * never told they are dispatching something that is already out.
 *
 * `dispatched` is the only dispatch state the load detail carries — no
 * timestamp, no channel — so this dialog cannot say when or how it went the
 * first time, and deliberately doesn't guess.
 *
 * The two switches at the foot are the endpoint's `include_route_map` /
 * `include_fuel_stops`, sent as chosen and echoed into the preview query, so
 * the message on screen is the message that goes. `resend` rides along with
 * them, set from the trip's own `dispatched` — never from which button opened
 * this dialog.
 */
export function DispatchTripDialog({ load, trip, open, onOpenChange }: DispatchTripDialogProps) {
  const [method, setMethod] = useState<DispatchMethod>(DispatchMethod.mobile);
  const [attributeUuid, setAttributeUuid] = useState<string>(AUTO_CHAT);
  const preselected = useRef(false);
  /* Both default ON, matching the endpoint's own defaults: a dispatch that
     carries the route and the fuel plan is the normal one, and a dispatcher
     who wants a bare message says so. */
  const [withMap, setWithMap] = useState(true);
  const [withFuelStops, setWithFuelStops] = useState(true);

  // A load filed without a number still gets a sentence, not "Load null".
  const loadLabel = load.load_number?.trim() ? `Load ${load.load_number}` : "This load";
  /* Neither flag reaches a push notification — the driver app reads the route
     and the fuel stops from its own endpoints — so on push the two switches
     are not shown at all rather than offered as no-ops. */
  const isPush = method === DispatchMethod.mobile;
  // The rendered preview only ever reflects telegram/email — push carries
  // none of it (its own docstring says so), so there is nothing to preview
  // while Mobile push is the selected channel.
  const preview = useDispatchPreviewQuery(trip.uuid, open && !isPush, {
    includeFuelStops: withFuelStops,
    includeRouteMap: withMap,
  });
  const attributes = useTelegramAttributesQuery(open && method === DispatchMethod.telegram);
  const dispatchMutation = useDispatchTripMutation();
  const canDispatch = useCan(PERMISSIONS.TRIP_DISPATCH);

  const isResend = trip.dispatched;

  /* The saved route — the same line the load-details map draws and the same one
     the message's map link points at. Only fetched once the map is asked for:
     most dispatches are sent without ever opening it. */
  const showMap = isPush || withMap;
  const { data: savedRoute } = useTripSavedRouteQuery(open && showMap ? trip.uuid : null);
  const routeLines = useMemo(() => toSavedRouteLines(savedRoute?.geometry), [savedRoute]);

  /* The rest of what the load page's map draws, from the same queries (cache
     hits when opened from there), so the dispatcher checks the route they are
     sending against the same picture. The live fuel plan's stations — what
     "Send the fuel stops" puts in the message, and what the driver app reads
     on push — drawn unless that switch is off. */
  const { data: fuelPlan } = useTripFuelPlanQuery(open && showMap ? trip.uuid : null);
  const fuelStopPins = useMemo(
    () => (isPush || withFuelStops ? toFuelStopPins(fuelPlan?.active?.stops) : []),
    [fuelPlan, isPush, withFuelStops],
  );
  /* And the truck, picked from the phone trail and the backend's current
     position exactly as the load page picks it. A finished load or leg's
     truck is on another job, so it is not drawn. */
  const isFinished =
    isLoadFinished(load.effective_status || load.status) || isTripFinished(trip.trip_status);
  const tracksTruck = open && showMap && !isFinished;
  const { data: positions } = useTripPositionsQuery(tracksTruck ? trip.uuid : null);
  const { data: currentPosition } = useTruckCurrentPositionQuery(
    tracksTruck ? (trip.truck?.uuid ?? null) : null,
  );
  const truckPin = useMemo(() => {
    if (!tracksTruck) return null;
    const position = driverPosition(positions?.points ?? [], trip.truck, currentPosition);
    return position ? toDriverPin(position, trip) : null;
  }, [tracksTruck, positions, trip, currentPosition]);
  const waypoints = useMemo(
    () =>
      waypointsForTrip(
        [...load.waypoints].sort((a, b) => a.order - b.order),
        trip.uuid,
        load.trip?.uuid,
      ),
    [load.waypoints, load.trip?.uuid, trip.uuid],
  );

  /* Preselect the chat already associated with one of the trip's drivers —
     that is overwhelmingly the one the dispatcher means. */
  useEffect(() => {
    // Once per dialog: after that the choice is the user's, "Automatic" included.
    if (!attributes.data || preselected.current) return;
    preselected.current = true;
    const driverUuids = new Set(trip.drivers.map((driver) => driver.uuid));
    const associated = attributes.data.find(
      (attribute) => attribute.driver && driverUuids.has(attribute.driver.uuid),
    );
    if (associated) setAttributeUuid(associated.uuid);
  }, [attributes.data, trip.drivers]);

  const needsAttribute = method === DispatchMethod.telegram;
  const canSend = !dispatchMutation.isPending && trip.drivers.length > 0;
  /* A 400 on a Telegram send is the backend's sentence about the chat (several
     linked, none connected) — shown under the picker, where the fix is. */
  const chatError =
    needsAttribute && httpStatusOf(dispatchMutation.error) === 400
      ? getApiErrorMessage(dispatchMutation.error, "Pick the chat to send from.")
      : null;

  const send = () => {
    if (!canSend) return;
    dispatchMutation.mutate(
      {
        tripUuid: trip.uuid,
        data: {
          dispatch_method: method,
          attribute_uuid: needsAttribute && attributeUuid !== AUTO_CHAT ? attributeUuid : null,
          /* True only for a trip that is already out. The backend refuses a
             second dispatch without it, and honours it by leaving
             `dispatched_at` / `dispatch_method` / `trip_status` alone — that
             first-dispatch milestone is what the load-stage timeline and the
             owner pay-period floor key off, so a resend must not rewrite it. */
          resend: isResend,
          include_fuel_stops: withFuelStops,
          include_route_map: withMap,
        },
      },
      { onSuccess: () => onOpenChange(false) },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !dispatchMutation.isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isResend ? "Send trip again" : "Send trip to driver"}</DialogTitle>
          <DialogDescription>
            {isResend
              ? `${loadLabel} is already dispatched and the driver can see it. Sending again notifies them a second time — pick the channel that will actually reach them.`
              : `${loadLabel} becomes visible in the driver app once the trip is dispatched.`}
          </DialogDescription>
        </DialogHeader>

        <div className="flex max-h-[70vh] flex-col gap-3 overflow-y-auto">
          <SegmentedControl
            value={method}
            onValueChange={(value) => setMethod(value as DispatchMethod)}
            options={METHOD_OPTIONS}
            aria-label="Dispatch method"
          />

          {needsAttribute ? (
            <Select value={attributeUuid} onValueChange={setAttributeUuid}>
              <SelectTrigger className="h-[42px] w-full rounded-[10px] border-line shadow-none">
                <SelectValue
                  placeholder={
                    attributes.isLoading ? "Loading chats…" : "Choose the chat to send from"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={AUTO_CHAT}>Automatic — the driver&apos;s linked chat</SelectItem>
                {(attributes.data ?? []).map((attribute) => (
                  <SelectItem key={attribute.uuid} value={attribute.uuid}>
                    {attribute.display_name}
                    {attribute.driver ? ` — ${attribute.driver.name}` : ""}
                  </SelectItem>
                ))}
                {attributes.data?.length === 0 ? (
                  <div className="px-3 py-2 text-sm text-label-secondary">
                    No Telegram chats connected.
                  </div>
                ) : null}
              </SelectContent>
            </Select>
          ) : null}
          {chatError ? <p className="text-sm text-destructive">{chatError}</p> : null}

          {trip.drivers.length === 0 ? (
            <p className="text-sm text-destructive">
              The trip has no driver — assign one before dispatching.
            </p>
          ) : null}

          {/* The exact render telegram/email will send — push carries none of
              this, so there is nothing to show while Mobile push is selected. */}
          {isPush ? null : preview.isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Spinner className="size-5" />
            </div>
          ) : preview.isError ? (
            <p className="py-4 text-sm text-destructive">
              {getApiErrorMessage(preview.error, "Could not render the dispatch preview.")}
            </p>
          ) : preview.data ? (
            <DispatchMessagePreview
              message={preview.data.rendered_message}
              className="max-h-[45vh]"
            />
          ) : null}

          {/* What rides along with a Telegram / email message. Both flags go to
              the endpoint as sent — the preview above re-renders under them,
              so it is the message that will actually go out. Hidden on push,
              which carries neither. */}
          {isPush ? null : (
            <div className="flex flex-col rounded-[10px] border border-line">
              <ExtraToggle
                icon={<IconMarkerPin01 className="size-5 shrink-0 text-label-tertiary" />}
                title="Send with the route map"
                hint="A Google Maps link routed through the stops — it opens the route drawn below."
                checked={withMap}
                onCheckedChange={setWithMap}
                disabled={dispatchMutation.isPending}
              />
              <div className="h-px bg-line" />
              <ExtraToggle
                icon={<IconFuel className="size-5 shrink-0 text-label-tertiary" />}
                title="Send the fuel stops"
                hint="Adds the live fuel plan's stop count and total cost to the message."
                checked={withFuelStops}
                onCheckedChange={setWithFuelStops}
                disabled={dispatchMutation.isPending}
              />
            </div>
          )}

          {/* On push the map is the dispatcher's own check of the route before
              sending; on Telegram / email it previews the link the switch adds. */}
          {showMap ? (
            <TripMapSection
              waypoints={waypoints}
              selectedWaypoint={null}
              routeLines={routeLines}
              fuelStops={fuelStopPins}
              driver={truckPin}
              provider={savedRoute?.provider ?? null}
            />
          ) : null}
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={dispatchMutation.isPending}
            className="flex h-9 items-center rounded-[10px] border border-line bg-surface px-3 text-sm font-medium text-label hover:bg-surface-secondary disabled:opacity-50"
          >
            Cancel
          </button>
          {canDispatch ? (
            <button
              type="button"
              onClick={send}
              disabled={!canSend}
              className="flex h-9 items-center gap-1.5 rounded-[10px] bg-primary px-4 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
            >
              {dispatchMutation.isPending ? (
                <Spinner className="size-4" />
              ) : (
                <IconSend01 className="size-4" />
              )}
              {isResend ? "Send again" : "Send"}
            </button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
