"use client";

import { memo, useEffect, useMemo, useState } from "react";

import { EdiTenderStatus } from "@/shared/api/generated/models";
import type { EdiTenderDetailRead, TenderWaypointRead } from "@/shared/api/generated/models";
import { useDrivingRoute, useGeocodedAddresses } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { formatDateTime, formatMoney } from "@/shared/lib/format";
import { ScopedLink } from "@/shared/ui";
import { RouteMapSurface, type RouteMapPoint } from "@/shared/ui/vehicle-map-surface";
import {
  IconClockRewind,
  IconContainer,
  IconCurrencyDollarCircle,
  IconMarkerPin01,
  IconMarkerPin04,
} from "@/shared/ui/icons";

import { formatRespondBy } from "../../model/formatters";
import { OPEN_TENDER_STATUSES, TENDER_PURPOSE_LABELS } from "../../model/status-labels";
import { PAYMENT_METHOD_LABELS, REFERENCE_LABELS } from "../../model/tender-labels";
import { TenderActions } from "./tender-actions";

const dash = (value: string | null | undefined): string =>
  value && value.trim() !== "" ? value : "—";

const isPickup = (waypoint: TenderWaypointRead): boolean => waypoint.type === "pickup";

const METERS_PER_MILE = 1609.344;

/** One line of address, in the order a label prints it. */
const waypointAddress = (waypoint: TenderWaypointRead): string => {
  const location = waypoint.location;
  if (!location) return "";
  return [
    location.address_line1,
    location.address_line2,
    location.city,
    location.state,
    location.postal_code,
  ]
    .filter((part) => part && String(part).trim() !== "")
    .join(", ");
};

/**
 * The appointment as one phrase. A stop carries a start and, when the 204 gave
 * two windows, an end — so this reads either as a moment or as a range.
 */
const waypointWindow = (waypoint: TenderWaypointRead): string | null => {
  const start = [waypoint.scheduled_start_date, waypoint.scheduled_start_time?.slice(0, 5)]
    .filter(Boolean)
    .join(" ");
  const end = [waypoint.scheduled_end_date, waypoint.scheduled_end_time?.slice(0, 5)]
    .filter(Boolean)
    .join(" ");
  if (!start) return null;
  return end && end !== start ? `${start} → ${end}` : start;
};

/**
 * How long the tender waited, as `5h:07m`.
 *
 * The clock runs to now only while the tender is still open. Once it is closed
 * the span ends where the record says it ended: `decided_at` for a tender
 * someone answered, and for an `expired` one the deadline it ran past. A
 * `superseded` or `failed` tender ended at neither — it stopped the moment a
 * revision replaced it or the transaction broke, which nothing records — so its
 * age is left unclaimed rather than stretched to a deadline it never reached.
 *
 * `now` is passed in rather than read here so an open tender's figure advances
 * while the drawer sits open — a dispatcher deciding on a tender should not be
 * reading the age it had when they opened it.
 */
const formatAge = (tender: EdiTenderDetailRead, now: number): string | null => {
  const start = new Date(tender.created_at).getTime();
  if (Number.isNaN(start)) return null;

  const isOpen = OPEN_TENDER_STATUSES.includes(tender.status);
  const closedAt =
    tender.decided_at ??
    (tender.status === EdiTenderStatus.expired ? (tender.respond_by ?? null) : null);
  if (!isOpen && !closedAt) return null;

  const end = isOpen ? now : new Date(closedAt as string).getTime();
  if (Number.isNaN(end)) return null;

  const minutes = Math.max(0, Math.floor((end - start) / 60_000));
  const hours = Math.floor(minutes / 60);
  // Past a day, `62h:14m` stops being a duration anyone reads at a glance.
  if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h`;
  return `${hours}h:${String(minutes % 60).padStart(2, "0")}m`;
};

/**
 * One cell of the facts table, drawing the rules on its own right and bottom.
 * The very last cell drops its right rule: in a half-filled bottom row that
 * rule has no neighbour to separate from and would hang in the empty space
 * (in a full row it sits under the container's own border anyway).
 */
function Fact({
  label,
  wide,
  children,
}: {
  label: string;
  /** Spans the whole row and wraps — for prose, which a third of a row truncates. */
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex min-h-[62px] min-w-0 flex-col justify-center gap-0.5 border-r border-b border-line bg-surface-card px-3 py-2 last:border-r-0",
        wide && "col-span-2 sm:col-span-3",
      )}
    >
      <span className="text-sm font-medium text-label-tertiary">{label}</span>
      <span
        className={cn(
          "min-w-0 text-sm font-semibold text-label",
          wide ? "break-words whitespace-pre-line" : "truncate",
        )}
      >
        {children}
      </span>
    </div>
  );
}

/**
 * One figure of the strip above the map: caption over icon + value. The icon
 * carries the accent, the number stays label-coloured — so the three read as a
 * row of figures rather than three links.
 *
 * `min-w-0` so the three shrink and truncate on the mobile drawer instead of
 * pushing the last one out of the card's clipped edge.
 */
function Stat({
  label,
  icon,
  children,
  title,
}: {
  label: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  /** Hover text for where the figure came from — the strip has no room to print it. */
  title?: string | null;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="truncate text-sm font-medium text-label-tertiary">{label}</span>
      <span
        title={title ?? undefined}
        className="flex min-w-0 items-center gap-1.5 text-base font-semibold text-label"
      >
        <span className="flex shrink-0 text-primary">{icon}</span>
        <span className="truncate">{children}</span>
      </span>
    </div>
  );
}

/** Numbered stop pin — pickup orange, dropoff blue, matching the waypoint language. */
function StopPin({ waypoint }: { waypoint: TenderWaypointRead }) {
  return (
    <span
      className={cn(
        "flex size-7 items-center justify-center rounded-full border-2 border-white text-xs font-bold text-white shadow-md",
        isPickup(waypoint) ? "bg-accent-orange" : "bg-primary",
      )}
    >
      {waypoint.sequence}
    </span>
  );
}

/** One stop of the route list: numbered badge, party, address, kind + window. */
function StopCard({ waypoint }: { waypoint: TenderWaypointRead }) {
  const address = waypointAddress(waypoint);
  const window = waypointWindow(waypoint);
  const pickup = isPickup(waypoint);

  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-card p-3">
      <span
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white",
          pickup ? "bg-accent-orange" : "bg-primary",
        )}
      >
        {waypoint.sequence}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate text-[13px] font-medium text-label">
          {dash(waypoint.location?.name)}
        </p>
        {address ? (
          <p className="truncate text-[13px] font-medium text-label-tertiary">{address}</p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "flex items-center gap-1.5 text-sm font-medium",
              pickup ? "text-accent-orange" : "text-primary",
            )}
          >
            {pickup ? (
              <IconContainer className="size-4" aria-hidden />
            ) : (
              <IconMarkerPin04 className="size-4" aria-hidden />
            )}
            {pickup ? "Pickup" : "Dropoff"}
          </span>
          {window ? (
            <>
              <span className="h-2.5 w-px bg-line" aria-hidden />
              <span className="text-[13px] font-medium text-label-tertiary">{window}</span>
            </>
          ) : null}
        </div>
        {waypoint.weight ? (
          <p className="text-xs text-label-tertiary">
            Weight: {waypoint.weight.toLocaleString()} lb
          </p>
        ) : null}
        {(waypoint.location?.contacts ?? []).map((contact, index) => (
          <p key={index} className="text-xs text-label-tertiary">
            {[contact.name, contact.phone, contact.email].filter(Boolean).join(" · ")}
          </p>
        ))}
        {(waypoint.notes ?? []).map((note, index) => (
          <p key={index} className="text-xs text-label-tertiary">
            {note}
          </p>
        ))}
      </div>
    </div>
  );
}

export interface TenderDetailPanelProps {
  data: EdiTenderDetailRead;
}

/**
 * Tender drawer body (Figma 3351:74761): the decision it is waiting on, the
 * shipment as one facts table, the route on the app's Mapbox surface (stop
 * addresses forward-geocoded — the preview carries no coordinates), and the
 * stops down a connected rail. The header band above it is
 * {@link TenderDrawerHeader}, which the drawer renders in every state.
 *
 * The tender arrives shaped like a Load — `waypoints`, named `references`, a
 * translated `payment_method` — so nothing here decodes X12, and there is no
 * raw draft left worth dumping at the bottom.
 *
 * The scheduled window is a **preview** of what the 204 asked for, not what the
 * Load will hold: accepting persists the first window, so a range shown here
 * can narrow to its start once the Load exists.
 */
export function TenderDetailPanel({ data }: TenderDetailPanelProps) {
  const isOpen = OPEN_TENDER_STATUSES.includes(data.status);

  const waypoints = useMemo(
    () => [...(data.waypoints ?? [])].sort((a, b) => a.sequence - b.sequence),
    [data.waypoints],
  );

  const addresses = useMemo(() => waypoints.map(waypointAddress), [waypoints]);
  const { points: geocoded, isResolving } = useGeocodedAddresses(addresses);
  // The driving line only makes sense once EVERY stop resolved — a partial
  // route (stop 1 → stop 3, skipping an unresolved 2) would lie.
  const resolvedInOrder = useMemo(() => {
    const points = geocoded.filter((p): p is NonNullable<typeof p> => p !== null);
    return points.length === waypoints.length && points.length > 1 ? points : [];
  }, [geocoded, waypoints.length]);
  const route = useDrivingRoute(resolvedInOrder);
  const mapPoints = useMemo(
    () =>
      waypoints
        .map((waypoint, index): RouteMapPoint | null => {
          const point = geocoded[index];
          return point
            ? {
                latitude: point.lat,
                longitude: point.lng,
                marker: <StopPin waypoint={waypoint} />,
              }
            : null;
        })
        .filter((point): point is RouteMapPoint => point !== null),
    [waypoints, geocoded],
  );

  /* Named references first, then the ones the partner sent under a qualifier we
     have no name for — shown as values rather than dropped. */
  const references = useMemo(() => {
    const named = Object.entries(data.references ?? {})
      .filter(([key, value]) => key !== "other" && typeof value === "string" && value.trim() !== "")
      .map(([key, value]) => ({ label: REFERENCE_LABELS[key] ?? key, value: value as string }));
    const other = (data.references?.other ?? []).map((value) => ({ label: "Reference", value }));
    return [...named, ...other];
  }, [data.references]);

  /* One flat list: the table lays it out three to a row (two on a phone), and
     the cells rule themselves, so a half-filled last row needs no filler. */
  const facts = useMemo(() => {
    const cells: { label: string; value: React.ReactNode; wide?: boolean }[] = [
      { label: "Partner", value: dash(data.partner?.partner_organization_name) },
      { label: "Respond by", value: formatRespondBy(data.respond_by) },
      {
        label: "Load",
        value: data.load ? (
          <ScopedLink
            href={`/edi/loads/${data.load.uuid}`}
            className="text-primary hover:underline"
          >
            {data.load.load_number ?? data.load.internal_id ?? data.load.uuid}
          </ScopedLink>
        ) : (
          <span className="font-medium text-label-tertiary">Not yet created</span>
        ),
      },
      { label: "Received", value: formatDateTime(data.created_at) },
      { label: "Weight", value: data.weight ? `${data.weight.toLocaleString()} lb` : "—" },
      {
        label: "Payment",
        value: data.payment_method
          ? (PAYMENT_METHOD_LABELS[data.payment_method] ?? data.payment_method)
          : "—",
      },
      { label: "SCAC", value: dash(data.scac) },
      // A cancellation at revision 2 must not read like the original tender —
      // the old header carried these, and the new one has no room for them.
      { label: "Type", value: TENDER_PURPOSE_LABELS[data.purpose] ?? data.purpose },
      { label: "Revision", value: String(data.revision) },
      ...references.map((reference) => ({ label: reference.label, value: reference.value })),
    ];
    if (data.decided_at) cells.push({ label: "Decided", value: formatDateTime(data.decided_at) });
    // Last, and full width: it is free text the partner wrote, not a field.
    if (data.decline_reason)
      cells.push({ label: "Decline reason", value: data.decline_reason, wide: true });
    return cells;
  }, [data, references]);

  /* Only an open tender's age moves, so only then is there anything to tick.
     A minute is the resolution the figure is printed at. */
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!isOpen) return;
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, [isOpen]);

  /**
   * Miles, in the order of who is most entitled to be believed: the distance
   * the partner put on the 204, then the backend's own figure, then our Mapbox
   * estimate over the geocoded stops. `mileage_source` separates the first two
   * (BAC-374 shipped it alongside `mileage`, undocumented — `stated` is the
   * partner's number, `computed` the backend's), and the Mapbox fallback stays:
   * a tender whose 204 named no distance still deserves one.
   */
  const mapboxMiles = route.meters === null ? null : Math.round(route.meters / METERS_PER_MILE);
  const miles = data.mileage != null ? Math.round(data.mileage) : mapboxMiles;
  const milesSource =
    data.mileage == null
      ? mapboxMiles === null
        ? null
        : "Estimated over the tender's stops"
      : data.mileage_source === "stated"
        ? "As stated by the partner on the 204"
        : data.mileage_source === "computed"
          ? "Computed by the backend"
          : null;
  const age = formatAge(data, now);

  return (
    <div className="flex min-h-full flex-col">
      {isOpen ? (
        <div className="shrink-0 border-b border-line p-4">
          <TenderActions
            tenderUuid={data.uuid}
            status={data.status}
            offeredRate={data.rate}
            variant="detail"
          />
        </div>
      ) : null}

      <div className="flex flex-col gap-3 p-4">
        {/* Who / when / what the shipment is — one table, three to a row */}
        <div className="overflow-hidden rounded-xl border border-line bg-surface-card">
          {/* Each cell carries its own right/bottom rule and the grid pulls the
              outermost ones past the clip, so the table is ruled inside and
              bounded by the container's border. */}
          <div className="-mr-px -mb-px grid grid-cols-2 sm:grid-cols-3">
            {facts.map((fact, index) => (
              <Fact key={`${fact.label}-${index}`} label={fact.label} wide={fact.wide}>
                {fact.value}
              </Fact>
            ))}
          </div>
        </div>

        {/* The trip at a glance, sitting on top of the map it describes. The
            strip outlives the map — a tender whose 204 carried no stops can
            still have an age, a stated mileage or an offered rate — but not the
            case where nothing holds at all, which would be three dashes in a
            box. Every figure in the strip has to be in this test: a superseded
            tender has no age, and one without stops has no Mapbox distance, so
            leaving `rate` out of it hid the partner's offer on exactly the
            tenders someone opens to look the offer up. */}
        {waypoints.length || age || miles !== null || data.rate != null ? (
          <div className="overflow-hidden rounded-xl border border-line">
            <div className="flex items-center gap-4 p-3">
              <Stat
                label="Miles"
                icon={<IconMarkerPin01 className="size-4" aria-hidden />}
                title={milesSource}
              >
                {miles === null ? "—" : `${miles.toLocaleString()} miles`}
              </Stat>
              <span className="h-9 w-px shrink-0 bg-line" aria-hidden />
              <Stat
                label="Quote (Rate)"
                icon={<IconCurrencyDollarCircle className="size-4" aria-hidden />}
              >
                {/* A 204 does not reliably carry a rate, so null stays common —
                    it is the absence of an offer, not a missing field. */}
                {data.rate == null ? (
                  <span className="text-label-tertiary">—</span>
                ) : (
                  formatMoney(data.rate)
                )}
              </Stat>
              <span className="h-9 w-px shrink-0 bg-line" aria-hidden />
              <Stat label="Age" icon={<IconClockRewind className="size-4" aria-hidden />}>
                {age ?? "—"}
              </Stat>
            </div>
            {waypoints.length ? (
              <RouteMapSurface
                points={mapPoints}
                line={route.line}
                isResolving={isResolving}
                className="h-[304px]"
              />
            ) : null}
          </div>
        ) : null}

        {/* The stops, threaded down one rail.

            Each row carries a segment ABOVE its dot and one BELOW, both
            `flex-1`: that centres the dot on its own card whatever height the
            card takes, and hands the gap between cards to the two segments
            that meet in it, so the rail reads as one unbroken line. Drawing
            only downwards leaves a break wherever the next card starts. */}
        {waypoints.length ? (
          <ol className="flex flex-col">
            {waypoints.map((waypoint, index) => (
              <li key={waypoint.sequence} className="flex items-stretch gap-2">
                <div className="flex w-4 shrink-0 flex-col items-center">
                  <span
                    className={cn("w-0.5 flex-1", index > 0 ? "bg-primary" : "bg-transparent")}
                  />
                  <span className="size-4 shrink-0 rounded-full border-[3px] border-primary bg-surface" />
                  <span
                    className={cn(
                      "w-0.5 flex-1",
                      index < waypoints.length - 1 ? "bg-primary" : "bg-transparent",
                    )}
                  />
                </div>
                <div className={cn("min-w-0 flex-1", index < waypoints.length - 1 && "pb-2")}>
                  <StopCard waypoint={waypoint} />
                </div>
              </li>
            ))}
          </ol>
        ) : null}
      </div>
    </div>
  );
}

export default memo(TenderDetailPanel);
