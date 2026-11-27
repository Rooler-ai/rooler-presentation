import type { SafetyTone } from "@/entities/safety";
import type { CitationRead } from "@/shared/api/generated/models";

/*
 * Words for the ticket's server-written enums. Display only: the status, the
 * seriousness and whether a result counts as a conviction all come from the
 * response — nothing here derives one from another.
 */

const label =
  (table: Readonly<Record<string, string>>) =>
  (value: string | null | undefined): string =>
    value ? (table[value] ?? value.replaceAll("_", " ")) : "";

export const OFFENSE_KIND_LABELS: Readonly<Record<string, string>> = {
  moving: "Moving",
  non_moving: "Non-moving",
  equipment: "Equipment",
  size_weight: "Size and weight",
  hos: "Hours of service",
  parking: "Parking",
  criminal: "Criminal",
  other: "Other",
};

export const SERIOUSNESS_LABELS: Readonly<Record<string, string>> = {
  serious: "Serious violation",
  not_serious: "Not serious",
  unknown: "Owner decides",
};

/** 383.51(c) serious traffic violations. */
export const SERIOUS_KIND_LABELS: Readonly<Record<string, string>> = {
  speeding_15_over: "Speeding 15 mph or more over",
  reckless_driving: "Reckless driving",
  erratic_lane_change: "Erratic or improper lane change",
  following_too_closely: "Following too closely",
  fatal_crash_traffic_control: "Traffic-law violation in a fatal crash",
  no_cdl: "Driving a CMV without a CDL",
  cdl_not_in_possession: "CDL not in possession",
  wrong_class_or_endorsement: "Wrong CDL class or endorsement",
  texting: "Texting while driving",
  handheld_phone: "Hand-held phone while driving",
};

export const HANDLING_LABELS: Readonly<Record<string, string>> = {
  undecided: "Not decided",
  pay: "Pay",
  fight: "Fight",
  traffic_school: "Traffic school",
};

export const HANDLED_BY_LABELS: Readonly<Record<string, string>> = {
  company: "Company",
  driver: "Driver",
  legal_plan: "Legal plan",
  attorney: "Attorney",
};

export const OUTCOME_LABELS: Readonly<Record<string, string>> = {
  pending: "Pending",
  dismissed: "Dismissed",
  not_guilty: "Not guilty",
  vacated: "Vacated",
  reduced: "Reduced",
  convicted: "Convicted",
  admin_finding: "Found guilty by an agency",
  guilty_plea: "Pleaded guilty",
  no_contest_plea: "Pleaded no contest",
  paid: "Paid",
  bail_forfeited: "Bail forfeited",
  release_violated: "Broke the release terms",
  dismissed_with_fine: "Dismissed with a fine",
  deferred: "Traffic school, deferral or diversion",
};

/** 383.51 Tables 1, 3 and 4: the offenses that disqualify on their own. */
export const DISQ_KIND_LABELS: Readonly<Record<string, string>> = {
  dui: "Driving under the influence",
  bac_04_cmv: "Alcohol 0.04 or more in a commercial vehicle",
  refused_test: "Refused an alcohol or drug test",
  leaving_scene: "Left the scene of a crash",
  felony_with_vehicle: "Used the vehicle in a felony",
  driving_while_disqualified: "Drove a commercial vehicle while disqualified",
  negligent_fatality: "Caused a death by negligent driving",
  felony_controlled_substance: "Used the vehicle in a drug felony",
  felony_human_trafficking: "Used the vehicle in human trafficking",
  rail_crossing: "Railroad crossing violation",
  oos_violation: "Violated an out-of-service order",
};

export const DISQ_TABLE_LABELS: Readonly<Record<string, string>> = {
  major: "Major offense (383.51 Table 1)",
  rail_crossing: "Railroad crossing (383.51 Table 3)",
  oos: "Out-of-service order (383.51 Table 4)",
};

/** What a person still has to check on a ticket (`review_reasons[]`), as a short title. */
export const REVIEW_REASON_LABELS: Readonly<Record<string, string>> = {
  unclear_charge: "Unclear charge",
  suspension_unknown: "License action not known",
  confirm_on_mvr: "Confirm on the next MVR",
  possible_duplicate: "Possible duplicate",
  court_timezone_needed: "Court time zone needed",
};

export const SOURCE_LABELS: Readonly<Record<string, string>> = {
  staff: "Entered by safety",
  inspection: "Inspection",
  driver_app: "Driver app",
  mvr: "MVR",
  import: "Import",
};

export const PAID_BY_LABELS: Readonly<Record<string, string>> = {
  company: "Company",
  driver: "Driver",
};

export const offenseKindLabel = label(OFFENSE_KIND_LABELS);
export const seriousnessLabel = label(SERIOUSNESS_LABELS);
export const seriousKindLabel = label(SERIOUS_KIND_LABELS);
export const handlingLabel = label(HANDLING_LABELS);
export const handledByLabel = label(HANDLED_BY_LABELS);
export const outcomeLabel = label(OUTCOME_LABELS);
export const disqKindLabel = label(DISQ_KIND_LABELS);
export const disqTableLabel = label(DISQ_TABLE_LABELS);
export const reviewReasonLabel = label(REVIEW_REASON_LABELS);
export const sourceLabel = label(SOURCE_LABELS);
export const paidByLabel = label(PAID_BY_LABELS);

/** `{value, label}` options for a select, in the table's order. */
export const optionsOf = (
  values: readonly string[],
  table: Readonly<Record<string, string>>,
): { value: string; label: string }[] =>
  values.map((value) => ({ value, label: table[value] ?? value }));

/** The colour of the server's `outcome` chip. */
export const outcomeTone = (outcome: string): SafetyTone => {
  switch (outcome) {
    case "pending":
      return "info";
    case "dismissed":
    case "not_guilty":
    case "vacated":
      return "success";
    case "reduced":
    case "deferred":
      return "warning";
    case "convicted":
    case "admin_finding":
    case "guilty_plea":
    case "no_contest_plea":
    case "paid":
    case "bail_forfeited":
    case "release_violated":
    case "dismissed_with_fine":
      return "danger";
    default:
      return "neutral";
  }
};

/** The colour of the server's `seriousness` chip. */
export const seriousnessTone = (seriousness: string): SafetyTone =>
  seriousness === "serious" ? "danger" : seriousness === "unknown" ? "attention" : "muted";

/** "Speeding 79/65" → the ticket's title: its number, else its charge, else "Ticket". */
export const citationTitle = (
  citation: Pick<CitationRead, "citation_number" | "offense_text">,
): string => citation.citation_number || citation.offense_text || "Ticket";

/** The seriousness line: "Serious violation · Following too closely". */
export const seriousnessText = (
  citation: Pick<CitationRead, "seriousness" | "serious_kind">,
): string =>
  [seriousnessLabel(citation.seriousness), seriousKindLabel(citation.serious_kind)]
    .filter(Boolean)
    .join(" · ");

/** The result line: "Reduced · to Defective equipment", "Pending". */
export const outcomeText = (citation: Pick<CitationRead, "outcome" | "reduced_to_text">): string =>
  citation.outcome === "reduced" && citation.reduced_to_text
    ? `${outcomeLabel(citation.outcome)} · to ${citation.reduced_to_text}`
    : outcomeLabel(citation.outcome);

/** Handling and who handles it: "Fight · Attorney". */
export const handlingText = (citation: Pick<CitationRead, "handling" | "handled_by">): string =>
  [handlingLabel(citation.handling), handledByLabel(citation.handled_by)]
    .filter(Boolean)
    .join(" · ");

/** "TX · I-35 mm 212". */
export const whereText = (citation: Pick<CitationRead, "state" | "location">): string =>
  [citation.state, citation.location].filter(Boolean).join(" · ");

/* ------------------------------------------------------------------ links */

/** A ticket's page. */
export const ticketHref = (uuid: string): string => `/safety/tickets/${uuid}`;

export const TICKETS_HREF = "/safety/tickets";

export const disputeHref = (uuid: string): string => `/safety/disputes/${uuid}`;

export const inspectionHref = (uuid: string): string => `/safety/inspection/${uuid}`;

export const driverHref = (uuid: string): string => `/hr/drivers/${uuid}`;

export const truckHref = (uuid: string): string => `/fleet/trucks/${uuid}`;

/**
 * `open_court_track` → Safety › Disputes' "New dispute". There's no "create
 * from a ticket" (backend reply, item 12): the board opens New dispute on the
 * inspection violation this ticket was written with (`?new=violation:{uuid}`,
 * else blank with `?new=1`), preselects "Fight the ticket" and, once the
 * dispute is open, links this ticket to its court track (`?citation={uuid}` →
 * `PUT /safety/disputes/{uuid}/court {citation_uuid}`).
 */
export const courtTrackHref = (citation: Pick<CitationRead, "uuid" | "violation_uuid">): string => {
  const params = new URLSearchParams({
    new: citation.violation_uuid ? `violation:${citation.violation_uuid}` : "1",
    citation: citation.uuid,
  });
  return `/safety/disputes?${params.toString()}`;
};
