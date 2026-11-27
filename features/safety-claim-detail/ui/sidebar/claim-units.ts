import type { ClaimDetailRead, VehicleAssignmentRead } from "@/shared/api/generated/models";

/*
 * The claim's own units (drivers, truck, trailer, load) and its incident
 * moment, as the Details edit reads and writes them. Pure, so it's testable
 * without the page.
 */

/** A date-only incident comes back as midnight UTC ("2026-10-02T00:00:00Z"). */
const MIDNIGHT_UTC = /^(\d{4}-\d{2}-\d{2})T00:00(?::00(?:\.0+)?)?(?:Z|\+00:00)?$/;

const pad = (n: number) => String(n).padStart(2, "0");

/** A `Date`'s local day, "YYYY-MM-DD". */
const localDay = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/**
 * The incident's day and time for the form: a date alone (or midnight UTC,
 * how the backend stores one) has no time; an instant is split into the local
 * day and "HH:MM" — the inverse of `incidentMoment`.
 */
export const splitIncidentMoment = (
  value: string | null | undefined,
): { date: string; time: string } => {
  if (!value) return { date: "", time: "" };
  const midnight = MIDNIGHT_UTC.exec(value);
  if (midnight) return { date: midnight[1]!, time: "" };
  if (!value.includes("T")) return { date: value.slice(0, 10), time: "" };
  const at = new Date(value);
  if (Number.isNaN(at.getTime())) return { date: value.slice(0, 10), time: "" };
  return { date: localDay(at), time: `${pad(at.getHours())}:${pad(at.getMinutes())}` };
};

/**
 * The incident's moment, the way the create form sends it: the day alone when
 * no time was given, else the local day + time as an instant.
 */
export const incidentMoment = (date: string, time?: string | null): string => {
  if (!time) return date;
  const local = new Date(`${date}T${time}`);
  return Number.isNaN(local.getTime()) ? date : local.toISOString();
};

/** The day a history date falls on: an instant's local day, a date as is. */
const dayOf = (value: string | null | undefined): string | null => {
  if (!value) return null;
  if (!value.includes("T")) return value.slice(0, 10);
  const at = new Date(value);
  return Number.isNaN(at.getTime()) ? value.slice(0, 10) : localDay(at);
};

export interface SuggestedUnit {
  uuid: string;
  number: string;
}

export interface DriverUnits {
  truck: SuggestedUnit | null;
  trailer: SuggestedUnit | null;
}

/**
 * The truck and trailer a driver had on `day`, from their assignment episodes
 * (`GET /drivers/{uuid}/vehicle-history`): the latest episode picked up on or
 * before the day and not dropped off before it, one per kind.
 */
export const unitsOnDay = (
  episodes: readonly VehicleAssignmentRead[],
  day: string,
): DriverUnits => {
  const covering = episodes
    .filter((episode) => {
      const from = dayOf(episode.pickup_date);
      const to = dayOf(episode.drop_off_date);
      return from !== null && from <= day && (to === null || to >= day);
    })
    .sort((a, b) => (dayOf(b.pickup_date) ?? "").localeCompare(dayOf(a.pickup_date) ?? ""));
  const truck = covering.find((episode) => episode.truck)?.truck;
  const trailer = covering.find((episode) => episode.trailer)?.trailer;
  return {
    truck: truck ? { uuid: truck.uuid, number: truck.truck_number ?? "" } : null,
    trailer: trailer ? { uuid: trailer.uuid, number: trailer.trailer_number ?? "" } : null,
  };
};

/** The units of a suggestion the form doesn't hold yet (null = nothing to offer). */
export const unitsToOffer = (
  suggestion: DriverUnits | null | undefined,
  current: { truck: string; trailer: string },
): DriverUnits | null => {
  if (!suggestion) return null;
  const truck =
    suggestion.truck && suggestion.truck.uuid !== current.truck ? suggestion.truck : null;
  const trailer =
    suggestion.trailer && suggestion.trailer.uuid !== current.trailer ? suggestion.trailer : null;
  return truck || trailer ? { truck, trailer } : null;
};

/** "truck 225 and trailer 5307", "truck 225", "trailer 5307". */
export const unitsPhrase = ({ truck, trailer }: DriverUnits): string =>
  [truck ? `truck ${truck.number}` : null, trailer ? `trailer ${trailer.number}` : null]
    .filter(Boolean)
    .join(" and ");

/** The claim's load: the incident link's, else the load in its linked records. */
export const claimLoad = (claim: ClaimDetailRead): { uuid: string; label: string } | null => {
  if (claim.incident?.load_uuid)
    return { uuid: claim.incident.load_uuid, label: claim.incident.load_number ?? "" };
  const record = (claim.linked_records ?? []).find((r) => r.kind === "load" && r.link?.uuid);
  return record?.link.uuid ? { uuid: record.link.uuid, label: record.label } : null;
};

/** What Linked records can't show yet: the units the claim has no link to. */
export const missingClaimUnits = (claim: ClaimDetailRead): string[] => {
  const linked = (kind: string) => (claim.linked_records ?? []).some((r) => r.kind === kind);
  return [
    claim.first_driver ? null : "driver",
    claim.truck || linked("truck") ? null : "truck",
    claim.trailer || linked("trailer") ? null : "trailer",
    claimLoad(claim) ? null : "load",
  ].filter((unit): unit is string => unit !== null);
};

/**
 * The backend's refusal of a unit from another company — `truck_uuid '<uuid>'
 * not found or not assigned to this company — assign the truck to the company
 * first` — in plain words; null for any other message.
 */
const UNIT_REFUSAL = /\b([a-z_]+)_uuid '[^']*' not found or not assigned to this company/i;

const UNIT_REFUSAL_MESSAGES: Record<string, string> = {
  truck: "This truck isn’t assigned to the claim’s company. Assign it to the company first.",
  trailer: "This trailer isn’t assigned to the claim’s company. Assign it to the company first.",
  driver: "This driver isn’t assigned to the claim’s company. Assign them to the company first.",
  load: "This load belongs to another company. Pick one of the claim’s company’s loads.",
};

export const unitRefusalMessage = (message: string | null | undefined): string | null => {
  const field = message ? UNIT_REFUSAL.exec(message)?.[1]?.toLowerCase() : undefined;
  if (!field) return null;
  const kind = field.endsWith("driver") ? "driver" : field;
  return (
    UNIT_REFUSAL_MESSAGES[kind] ??
    `This ${kind.replace(/_/g, " ")} isn’t assigned to the claim’s company. Assign it to the company first.`
  );
};
