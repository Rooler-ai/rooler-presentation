import { formatLongDate, formatShortDate, todayIso } from "@/entities/safety/lib/dates";
import {
  safetyDeadlinePill,
  safetyDeadlinesChip,
  safetyDeadlineState,
} from "@/entities/safety/lib/deadlines";
import type {
  SafetyDeadlineRow,
  SafetyFactStripItem,
  SafetyLinkTile,
} from "@/entities/safety/model/record-main";
import type { SafetyTone } from "@/entities/safety/model/tone";
import type {
  CrashDetail,
  CrashPageRead,
  DisputeCard,
  IncidentFileRead,
  MatterRead,
  OpenItem,
  PostAccidentTestRead,
} from "@/shared/api/generated/models";
import { capitalize, formatDateTime, formatMoney } from "@/shared/lib/format";

import {
  crashPlace,
  driverCitedLabel,
  formatClockTime,
  formatCrashDay,
  pageLevelLabel,
  preventabilityTone,
  severityChips,
} from "./crash-format";
import { ticketUnknownAction } from "./crash-tests";
import {
  POST_ACCIDENT_TEST_KIND_LABELS,
  POST_ACCIDENT_TEST_STATUS_LABELS,
} from "./record-test-form";

/*
 * The crash page's Main tab (Figma 6072:93415, plan
 * docs/tasks/crash-detail-redesign.md): what its panels say, built from
 * `CrashDetail`. Server sentences (`tests.label`, `preventability`) are shown
 * as sent; this file only joins and words the facts.
 */

type CrashFacts = {
  fatalities?: number | null;
  injuries?: number | null;
  towaway?: boolean | null;
  hazmat_release?: boolean | null;
  recordable?: boolean | null;
};

/**
 * The Severity cell: "Injury · tow-away", "Fatal · injury", "Tow-away ·
 * hazmat released" — FMCSA's three recordable kinds present, in that order,
 * then a hazmat release (it adds a severity point); "Not recordable" for an
 * incident with none of them.
 */
export const crashSeverityText = (crash: CrashFacts): string => {
  const kinds = [
    crash.fatalities ? "fatal" : null,
    crash.injuries ? "injury" : null,
    crash.towaway ? "tow-away" : null,
  ].filter((kind): kind is string => kind !== null);
  if (kinds.length === 0) return crash.recordable === false ? "Not recordable" : "—";
  if (crash.hazmat_release) kinds.push("hazmat released");
  const text = kinds.join(" · ");
  return capitalize(text);
};

/**
 * The page's title (handoff 40: the 390.15(b)(1) `place`): "Crash · Oct 2,
 * 2026 · Cookeville, TN", or "Incident · Nov 24, 2026 · Bossier City, LA" for
 * a crash below FMCSA's reporting threshold (`recordable: false`).
 */
export const crashPageTitle = (
  crash: Pick<CrashDetail, "recordable" | "occurred_on" | "place" | "city" | "state" | "location">,
): string => {
  const day = formatCrashDay(crash.occurred_on);
  return [
    crash.recordable === false ? "Incident" : "Crash",
    day === "—" ? null : day,
    crash.place?.trim() || crashPlace(crash),
  ]
    .filter(Boolean)
    .join(" · ");
};

/** The crash is below FMCSA's reporting threshold: no SMS, register, preventability. */
export const isIncident = (crash: Pick<CrashDetail, "recordable">): boolean =>
  crash.recordable === false;

/**
 * The header's chips (FRONTEND-322 #2): the severity (killed, injuries,
 * tow-away, hazmat), "Legal hold" while the crash's records are held, and the
 * preventability chip as the server words it (none on an incident).
 */
export const crashHeadChips = (
  crash: Pick<
    CrashDetail,
    | "fatalities"
    | "injuries"
    | "towaway"
    | "hazmat_release"
    | "legal_hold"
    | "held"
    | "preventability"
    | "recordable"
  >,
): { key: string; label: string; tone: SafetyTone }[] => [
  ...severityChips(crash).map((chip) => ({ key: chip.label, ...chip })),
  ...(crash.hazmat_release
    ? [{ key: "hazmat", label: "Hazmat released", tone: "danger" as SafetyTone }]
    : []),
  ...(crash.legal_hold || crash.held
    ? [{ key: "hold", label: "Legal hold", tone: "warning" as SafetyTone }]
    : []),
  ...(isIncident(crash)
    ? []
    : [
        {
          key: "preventability",
          label: crash.preventability?.trim() || "Not reviewed",
          tone: preventabilityTone(crash.preventability),
        },
      ]),
];

/** Crash points as a plain figure; "—" when the server has no estimate. */
const pointsText = (points: number | null | undefined): string =>
  points === null || points === undefined ? "—" : String(points);

/** The top strip (Figma 6159:97173): Severity · Post-accident test · Preventability · Crash points today. */
export const crashFactStrip = (
  crash: CrashFacts & {
    tests?: { label?: string | null } | null;
    preventability?: string | null;
    points?: number | null;
  },
): SafetyFactStripItem[] => [
  { label: "Severity", value: crashSeverityText(crash) },
  { label: "Post-accident test", value: crash.tests?.label?.trim() || "—" },
  { label: "Preventability", value: crash.preventability?.trim() || "Not reviewed" },
  { label: "Crash points today", value: pointsText(crash.points) },
];

/**
 * FMCSA's Crash Preventability Determination Program types
 * (`cpdp_crash_type`, backend handoff 03), as the What happened chip says
 * them. `none` (not a reviewable type) has no chip; a key we don't know is
 * shown in sentence case.
 */
export const CPDP_CRASH_TYPE_LABELS: Record<string, string> = {
  struck_in_rear: "Rear-ended",
  struck_side_at_rear: "Struck at the rear side",
  legally_stopped: "Hit while stopped",
  wrong_direction: "Other driver going the wrong way",
  illegal_turn: "Other driver's illegal turn",
  failed_to_stop_or_slow: "Other driver didn't slow down",
  failed_to_stop_traffic_control: "Other driver ran a signal",
  under_influence: "Other driver impaired",
  other_driver_medical: "Other driver's medical emergency",
  cargo_equipment_debris: "Debris on the road",
  infrastructure_failure: "Road or bridge failure",
  animal_strike: "Animal strike",
  suicide: "Suicide",
  other_rare: "Rare circumstances",
  other_driver_asleep_distracted: "Other driver asleep or distracted",
  other_driver_asleep: "Other driver asleep",
  other_driver_distracted: "Other driver distracted",
  sideswiped_same_direction: "Sideswiped",
  private_drive_entry: "Other driver from a private drive",
  other_driver_lost_control: "Other driver lost control",
  non_motorist: "Pedestrian or cyclist",
  video_evidence: "Video shows the other driver at fault",
};

export const crashTypeLabel = (
  value: string | null | undefined,
  /** The server's types for the crash's date (`crash_types`): their labels win. */
  options?: readonly { key: string; label: string }[] | null,
): string | null => {
  const key = value?.trim();
  if (!key || key === "none") return null;
  const served = options?.find((option) => option.key === key)?.label?.trim();
  if (served) return served;
  const known = CPDP_CRASH_TYPE_LABELS[key];
  if (known) return known;
  const words = key.replace(/_/g, " ");
  return capitalize(words);
};

/** What happened's chips: the crash type, a work zone, the vehicles involved. */
export const whatHappenedChips = (crash: {
  cpdp_crash_type?: string | null;
  crash_types?: readonly { key: string; label: string }[] | null;
  in_construction_work_zone?: boolean | null;
  vehicles_involved?: number | null;
}): string[] => {
  const vehicles = crash.vehicles_involved;
  return [
    crashTypeLabel(crash.cpdp_crash_type, crash.crash_types),
    crash.in_construction_work_zone ? "Work zone" : null,
    vehicles ? `${vehicles} ${vehicles === 1 ? "vehicle" : "vehicles"}` : null,
  ].filter((chip): chip is string => chip !== null);
};

/** A "What happened" source as the caption names it ("the police report"). */
const sourcePhrase = (source: { kind: string; label: string }): string | null => {
  switch (source.kind) {
    case "fmcsa":
      return "FMCSA’s record";
    case "report":
      return "your report";
    case "police_report":
      return "the police report";
    case "driver_statement":
      return "the driver’s statement";
    case "telematics":
      return `the ${source.label.trim().replace(/ event$/i, "")} events`;
    case "units":
      return "what’s linked in Rooler";
    default:
      return source.label.trim() || null;
  }
};

const joinAnd = (parts: string[]): string =>
  parts.length <= 1
    ? (parts[0] ?? "")
    : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;

/**
 * "What happened" (handoff 39): the text — a person's, as typed, or Rooler's
 * from its sources — with who wrote it under it ("Written by Sage Ali";
 * "Written by Rooler from FMCSA’s record and the police report"), what isn't
 * on file yet (amber) and whether a rewrite is queued. A crash read before the
 * field shows its `description`. `story` null = nothing to show.
 */
export const whatHappenedView = (
  crash: Pick<CrashDetail, "what_happened" | "description">,
): { story: string | null; caption: string | null; missing: string | null; pending: boolean } => {
  const what = crash.what_happened;
  if (!what) {
    return {
      story: crash.description?.trim() || null,
      caption: null,
      missing: null,
      pending: false,
    };
  }
  const sources = what.sources ?? [];
  const phrases = sources.map(sourcePhrase).filter((p): p is string => Boolean(p));
  const caption =
    what.source === "written"
      ? sources[0]?.label?.trim() || null
      : phrases.length > 0
        ? `Written by Rooler from ${joinAnd(phrases)}`
        : "Written by Rooler";
  const story = what.text?.trim() || null;
  return {
    story,
    caption: story ? caption : null,
    missing: what.source === "written" ? null : what.missing?.trim() || null,
    pending: what.pending === true,
  };
};

/** Where, in full: "I-40 W near Cookeville, TN", the road alone, or the town. */
export const crashWhere = (crash: {
  location?: string | null;
  city?: string | null;
  state?: string | null;
}): string | null => {
  const road = crash.location?.trim() || null;
  const city = crash.city?.trim();
  const town = city ? crashPlace({ city, state: crash.state }) : crash.state?.trim() || null;
  if (road && town && city && !road.includes(city)) return `${road} near ${town}`;
  return road ?? town;
};

/**
 * What happened's tertiary line (Figma 6072:93415): "Incident Oct 2, 2026,
 * 1:20 AM · I-40 W near Cookeville, TN · claim CL-000123, opened Oct 12" —
 * the claim's number with the day it was opened (BAC-493), or "closed" once
 * it is.
 */
export const crashIncidentLine = (crash: {
  occurred_on?: string | null;
  occurred_time?: string | null;
  location?: string | null;
  city?: string | null;
  state?: string | null;
  claim?: {
    claim_number?: string | null;
    closed?: boolean | null;
    opened_on?: string | null;
  } | null;
}): string => {
  const day = formatCrashDay(crash.occurred_on);
  const time = formatClockTime(crash.occurred_time);
  const when = day === "—" ? null : `Incident ${day}${time ? `, ${time}` : ""}`;

  const where = crashWhere(crash);

  const opened = formatShortDate(crash.claim?.opened_on);
  const claim = crash.claim
    ? `claim ${crash.claim.claim_number?.trim() || "opened"}${
        crash.claim.closed ? ", closed" : opened ? `, opened ${opened}` : ""
      }`
    : null;

  return [when, where, claim].filter(Boolean).join(" · ");
};

/** A test row's title: "Alcohol test · Terrell Watts". */
export const postAccidentTestTitle = (
  test: Pick<PostAccidentTestRead, "kind" | "driver">,
): string =>
  [POST_ACCIDENT_TEST_KIND_LABELS[test.kind] ?? test.kind, test.driver?.full_name?.trim() || null]
    .filter(Boolean)
    .join(" · ");

/**
 * A test row's status line: "Required · due Oct 02, 2026, 09:20 AM · stop
 * trying …" until it is collected, then "Done · collected … · on time".
 */
export const postAccidentTestLine = (
  test: Pick<PostAccidentTestRead, "status" | "collected_at" | "on_time" | "due_by" | "stop_by">,
): string =>
  [
    POST_ACCIDENT_TEST_STATUS_LABELS[test.status] ?? test.status,
    test.collected_at ? `collected ${formatDateTime(test.collected_at)}` : null,
    test.on_time === true ? "on time" : test.on_time === false ? "late" : null,
    !test.collected_at && test.due_by ? `due ${formatDateTime(test.due_by)}` : null,
    !test.collected_at && test.stop_by ? `stop trying ${formatDateTime(test.stop_by)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

/** The driver as the crash page names them: by first name, else "our driver". */
const driverCalled = (driverName: string | null | undefined): string =>
  driverName?.trim().split(/\s+/)[0] || "our driver";

/** The ticket box's question (Figma 6163:97339): "Was Terrell ticketed?". */
export const ticketQuestion = (driverName: string | null | undefined): string =>
  `Was ${driverCalled(driverName)} ticketed?`;

/** The same question as a deadline: "Answer whether Terrell was ticketed". */
export const ticketTask = (driverName: string | null | undefined): string =>
  `Answer whether ${driverCalled(driverName)} was ticketed`;

/**
 * Under the question: the answer, when it was given and by whom — "No ·
 * answered Oct 02, 2026, 09:10 AM by Rachel Kim" (`ticket_answered_by`,
 * BAC-489; none for an answer from FMCSA).
 */
export const ticketAnswerLine = (crash: {
  driver_cited?: string | null;
  ticket_answered_at?: string | null;
  ticket_answered_by?: { name?: string | null } | null;
}): string => {
  const by = crash.ticket_answered_by?.name?.trim();
  return [
    driverCitedLabel(crash.driver_cited),
    crash.ticket_answered_at
      ? `answered ${formatDateTime(crash.ticket_answered_at)}${by ? ` by ${by}` : ""}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
};

/** The ticket matters to the tests while the server waits on it. */
const TICKET_STATES = new Set(["watch_for_ticket", "not_confirmed"]);

/**
 * Deadlines (Figma 6159:96833). To do, by day: the ticket question while the
 * server waits on it (answered: a green "Done Oct 2" row), each test still due
 * (its due day; late once its stop time is past). Then the dates that only
 * inform, grey: the crash points drop (the time weight falls), the crash leaves
 * the SMS (2 years), and how long the crash stays on the register. The chip
 * judges the to-do rows; an answered ticket counts as on time.
 */
export const crashDeadlines = (
  crash: Pick<
    CrashDetail,
    | "driver"
    | "driver_cited"
    | "ticket_answered_at"
    | "tests"
    | "open_items"
    | "post_accident_tests"
    | "crash_indicator"
    | "retain_until"
    | "recordable"
    | "history"
  >,
  now: Date = new Date(),
): { rows: SafetyDeadlineRow[]; chip: { label: string; tone: SafetyTone } | null } => {
  const todo: (SafetyDeadlineRow & { day: string })[] = [];
  const done: SafetyDeadlineRow[] = [];

  const question = ticketTask(crash.driver?.full_name);
  const answered = crash.driver_cited === "yes" || crash.driver_cited === "no";
  if (answered && crash.ticket_answered_at) {
    done.push({
      key: "ticket",
      title: question,
      sub: crash.driver_cited === "yes" ? "A moving violation" : "No ticket",
      state: "ok",
      dot: "success",
      pill: { label: `Done ${formatShortDate(crash.ticket_answered_at)}`, tone: "success" },
    });
  } else if (!answered && TICKET_STATES.has(crash.tests?.state ?? "")) {
    const overdue = (crash.open_items ?? []).some((item) => item.code === "ticket_not_confirmed");
    todo.push({
      key: "ticket",
      day: "",
      title: question,
      sub: crash.tests?.line?.trim() || "The tests depend on the answer",
      state: overdue ? "late" : "soon",
      pill: overdue
        ? { label: "Not confirmed", tone: "danger" }
        : { label: "Waiting", tone: "warning" },
    });
  }

  for (const test of crash.post_accident_tests ?? []) {
    const day = test.due_by?.slice(0, 10);
    if (test.status !== "required" || test.collected_at || !day) continue;
    const late = test.reason_needed || (test.stop_by ? new Date(test.stop_by) < now : false);
    todo.push({
      key: `test-${test.uuid}`,
      day,
      title: postAccidentTestTitle(test),
      sub: [
        test.due_by ? `Due ${formatDateTime(test.due_by)}` : null,
        test.stop_by ? `stop trying ${formatDateTime(test.stop_by)}` : null,
      ]
        .filter(Boolean)
        .join(" · "),
      state: late ? "late" : safetyDeadlineState(day, now),
      pill: late ? { label: "Past the stop time", tone: "danger" } : safetyDeadlinePill(day, now),
    });
  }
  // The ticket first (it decides the tests), then the tests by due day.
  todo.sort((a, b) =>
    a.day === b.day ? 0 : a.day === "" ? -1 : b.day === "" ? 1 : a.day < b.day ? -1 : 1,
  );

  // An incident has no SMS or register dates; an old crash (history) is off both.
  const info: SafetyDeadlineRow[] = [];
  const today = todayIso(now);
  const informs = (
    key: string,
    ahead: { title: string; sub: string },
    passed: { title: string; sub: string },
    day: string | null | undefined,
    passedFlag?: boolean | null,
  ) => {
    if (!day) return;
    const isPast = passedFlag ?? day.slice(0, 10) <= today;
    const words = isPast ? passed : ahead;
    info.push({
      key,
      title: words.title,
      sub: words.sub,
      state: "ok",
      dot: "muted",
      pill: { label: formatLongDate(day), tone: "muted" },
    });
  };
  const indicator = crash.crash_indicator;
  if (crash.recordable !== false && !crash.history) {
    if (indicator?.drops_on && (indicator.points ?? 0) > 0) {
      const after = (indicator.severity ?? 0) * Math.max(0, (indicator.time_weight ?? 1) - 1);
      informs(
        "drop",
        {
          title: "Crash points drop",
          sub: `From ${indicator.points} to ${after} as the crash ages`,
        },
        { title: "Crash points dropped", sub: "The time weight fell as the crash aged" },
        indicator.drops_on,
        indicator.drops_on_passed,
      );
    }
    informs(
      "sms",
      { title: "Leaves the SMS", sub: "Out of the Crash Indicator 2 years after the crash" },
      { title: "Left the SMS", sub: "Out of the Crash Indicator 2 years after the crash" },
      indicator?.ages_out_on,
      indicator?.ages_out_passed,
    );
    informs(
      "keep",
      {
        title: "Keep it on the register",
        sub: "The accident register keeps a crash 3 years (49 CFR 390.15(b))",
      },
      {
        title: "Left the register",
        sub: "The accident register keeps a crash 3 years (49 CFR 390.15(b))",
      },
      crash.retain_until,
    );
  }

  const rows = [...todo.map(({ day: _day, ...row }) => row), ...done, ...info];
  const chip = safetyDeadlinesChip([
    ...todo.map((row) => row.state),
    ...done.map((row) => row.state),
  ]);
  return { rows, chip };
};

/**
 * Preventability's tertiary line (Figma 6166:97513): what a "not
 * preventable" finding does to this crash — before FMCSA decides, and after.
 */
export const preventabilityNote = (
  crash: Pick<CrashDetail, "preventability" | "points" | "driver">,
): string => {
  const who = crash.driver?.full_name?.trim().split(/\s+/)[0];
  const psp = who ? `${who}’s PSP record` : "the driver’s PSP record";
  if (crash.preventability === "Not preventable")
    return `FMCSA found it not preventable: it no longer counts in your Crash Indicator, and the finding is on ${psp}. It stays on FMCSA’s list.`;
  if (crash.preventability === "Preventable")
    return "FMCSA found it preventable: it keeps counting in your Crash Indicator until it ages out.";
  const points = crash.points ?? 0;
  const counting =
    points > 0
      ? ` the crash stops counting in your Crash Indicator (${points} ${points === 1 ? "point" : "points"} today) and`
      : "";
  return `If FMCSA finds it not preventable,${counting} the finding is noted on ${psp}. It stays on FMCSA’s list.`;
};

/**
 * Preventability's sentence under the chip (handoff 43 `preventability_line`):
 * the server's, else — while the crash has no type — that the police report
 * decides it. Null when the chip says it all.
 */
export const preventabilityLine = (
  crash: Pick<CrashDetail, "preventability_line" | "cpdp_crash_type">,
): string | null =>
  crash.preventability_line?.trim() ||
  (crash.cpdp_crash_type
    ? null
    : "The police report decides it: set the crash type from the report to see whether FMCSA reviews it.");

/**
 * The note under the Crash Indicator line, unless it would say the
 * not-preventable finding a second time (the indicator line already does).
 */
export const preventabilityNoteShown = (
  crash: Pick<CrashDetail, "preventability" | "points" | "driver" | "crash_indicator">,
): string | null => {
  const indicatorLine = crash.crash_indicator?.line?.toLowerCase() ?? "";
  if (crash.preventability === "Not preventable" && indicatorLine.includes("not preventable"))
    return null;
  return preventabilityNote(crash);
};

/** A dispute stage key the server sent raw, as words (the next step's fallback). */
const DISPUTE_STAGE_WORDS: Record<string, string> = {
  needs_document: "Upload the crash report",
  ready_to_file: "File it in DataQs",
  drafted: "File it in DataQs",
  filed: "Waiting for the decision",
};

const stageWords = (stage: string | null | undefined): string | null => {
  const key = stage?.trim();
  if (!key) return null;
  return DISPUTE_STAGE_WORDS[key] ?? (key.includes("_") ? capitalize(key.replace(/_/g, " ")) : key);
};

/**
 * Preventability's name: value rows (Figma 6159:96868). Review — the crash's
 * preventability review (its number and owner); Next — the server's next step
 * and its day, or "Closed" with the day it closed; then a "Dispute" row per
 * other dispute on the crash (duplicate crash, not reportable, not our crash),
 * worded by its kind. The dispute card (`GET /disputes`, the newest on the
 * crash) only fills in the review's owner and next step when it is that
 * review.
 */
export const preventabilityRows = (
  crash: Pick<CrashDetail, "preventability_review" | "record_disputes">,
  card:
    | Pick<
        DisputeCard,
        | "uuid"
        | "number"
        | "kind"
        | "owner"
        | "target_date"
        | "stage"
        | "status_label"
        | "closed_at"
        | "next_action"
      >
    | null
    | undefined,
): { key: string; label: string; value: string }[] => {
  const rows: { key: string; label: string; value: string }[] = [];
  const review = crash.preventability_review ?? null;
  // Before the field (an older answer): the card, when it is the preventability review.
  const reviewCard =
    card && (review ? card.uuid === review.uuid : card.kind === "crash_preventability")
      ? card
      : null;
  if (review || reviewCard) {
    const number = review?.claim_number?.trim() || reviewCard?.number || null;
    const owner = reviewCard?.owner?.full_name?.trim() || null;
    const value = [number, owner].filter(Boolean).join(" · ");
    rows.push({
      key: "review",
      label: "Review",
      value: value || review?.stage_label?.trim() || reviewCard?.status_label || "Open",
    });
    const closedOn = reviewCard?.closed_at ?? null;
    if (review?.closed || closedOn) {
      const day = formatShortDate(closedOn);
      rows.push({ key: "next", label: "Closed", value: day || "Closed" });
    } else {
      const nextDay = reviewCard?.next_action?.date ?? reviewCard?.target_date ?? null;
      const text =
        reviewCard?.next_action?.text?.trim() ||
        stageWords(reviewCard?.stage) ||
        review?.stage_label?.trim() ||
        null;
      const next = [nextDay ? formatShortDate(nextDay) : null, text].filter(Boolean).join(" · ");
      if (next) rows.push({ key: "next", label: "Next", value: next });
    }
  }

  const others = [...(crash.record_disputes ?? [])];
  // Before the field: a card that isn't the review is one of the other disputes.
  if (card && !reviewCard && !others.some((ref) => ref.uuid === card.uuid))
    others.push({
      uuid: card.uuid,
      claim_number: card.number,
      kind_label: card.kind ? capitalize(card.kind.replace(/_/g, " ")) : null,
      stage_label: card.status_label,
      closed: Boolean(card.closed_at),
    });
  for (const ref of others) {
    rows.push({
      key: `dispute-${ref.uuid}`,
      label: "Dispute",
      value:
        [
          ref.claim_number?.trim() || null,
          ref.kind_label?.trim() || null,
          ref.closed ? "closed" : ref.stage_label?.trim() || null,
        ]
          .filter(Boolean)
          .join(" · ") || "Open",
    });
  }
  return rows;
};

/**
 * The crash file page's "Add a matter", opened on arrival (`?add_matter=`):
 * empty opens the kinds with nothing picked; `claim` picks a claim kind — the
 * crash page's "Open a claim" goes through the crash file, so the legal hold
 * and the insurer notice come with it. The file page reads the param.
 */
export const ADD_MATTER_PARAM = "add_matter";

export const addMatterHref = (fileHref: string, kind: string | null = null): string =>
  `${fileHref}${fileHref.includes("?") ? "&" : "?"}${ADD_MATTER_PARAM}=${encodeURIComponent(kind ?? "")}`;

/**
 * Linked records (Figma 6159:96886): the crash file (its page), a tile per claim
 * in the crash's file (`claims`, BAC-564 #15; the single `claim` as the
 * fallback) with the day it was opened (BAC-493) — or "Open a claim" while
 * there is none (`canOpenClaim`) — the police report (amber while it isn't on file), the
 * dispute, and the truck · trailer · load (BAC-490, in the one tile as the
 * frame draws it) with the drivers. Links are company-less (`ScopedLink`
 * scopes them).
 */
export const crashLinkTiles = (
  crash: Pick<
    CrashDetail,
    | "uuid"
    | "occurred_on"
    | "files_line"
    | "claim"
    | "claims"
    | "police_report_on_file"
    | "police_report_number"
    | "recordable"
    | "state_report_required"
    | "truck"
    | "trailer"
    | "driver"
    | "second_driver"
    | "load"
  >,
  dispute: Pick<DisputeCard, "uuid" | "number" | "title" | "status_label"> | null | undefined,
  { fileHref, canOpenClaim }: { fileHref: string | null; canOpenClaim: boolean },
): SafetyLinkTile[] => {
  const tiles: SafetyLinkTile[] = [];
  const day = formatShortDate(crash.occurred_on);

  if (fileHref)
    tiles.push({
      key: "file",
      title: day ? `Crash file · ${day}` : "Crash file",
      sub: crash.files_line?.trim() || "Matters, records and who is involved",
      href: fileHref,
      warn: false,
    });

  // The file's disputes have their own tile (below), so only the claims here.
  const claims = (crash.claims ?? []).filter((ref) => (ref.matter ?? "claim") === "claim");
  if (!claims.length && crash.claim) claims.push(crash.claim);
  claims.forEach((claim, index) => {
    const opened = formatShortDate(claim.opened_on);
    const kind = claim.kind_label?.trim() || "Claim";
    tiles.push({
      key: index === 0 ? "claim" : `claim-${claim.uuid}`,
      title: claim.claim_number?.trim() || kind,
      sub: claim.closed
        ? `${kind} · closed`
        : opened
          ? `${kind} · opened ${opened}`
          : `${kind} · open`,
      href: `/safety/claims/${claim.uuid}`,
      warn: false,
    });
  });
  // Through the crash file's Add a matter (the hold and the insurer notice come with it).
  if (!claims.length && canOpenClaim && fileHref)
    tiles.push({
      key: "claim",
      title: "Open a claim",
      sub: "No claim for this crash yet",
      href: addMatterHref(fileHref, "claim"),
      warn: false,
    });

  const reportNumber = crash.police_report_number?.trim();
  // An incident needs no state crash report unless a report number or file says one exists.
  const reportNeeded = crash.recordable !== false || crash.state_report_required === true;
  if (crash.police_report_on_file || reportNeeded)
    tiles.push(
      crash.police_report_on_file
        ? {
            key: "police",
            title: "Police report",
            sub: reportNumber ? `Report ${reportNumber} · on file` : "On file",
            href: null,
            warn: false,
          }
        : {
            key: "police",
            title: "State crash report missing",
            // An incident has no Preventability panel: its report goes in Documents.
            sub:
              crash.recordable === false
                ? reportNumber
                  ? `Report ${reportNumber} · upload it on the Documents tab`
                  : "Upload it on the Documents tab"
                : reportNumber
                  ? `Report ${reportNumber} · upload it under Preventability`
                  : "Upload it under Preventability",
            href: null,
            warn: true,
          },
    );

  if (dispute)
    tiles.push({
      key: "dispute",
      title: [dispute.number, dispute.title?.trim() || null].filter(Boolean).join(" · "),
      sub: dispute.status_label,
      href: `/safety/disputes/${dispute.uuid}`,
      warn: false,
    });

  const units = [
    crash.truck?.truck_number ? `Truck ${crash.truck.truck_number}` : null,
    crash.trailer?.trailer_number ? `trailer ${crash.trailer.trailer_number}` : null,
    crash.load?.load_number ? `load ${crash.load.load_number}` : null,
  ].filter(Boolean);
  const drivers = [crash.driver?.full_name, crash.second_driver?.full_name]
    .map((name) => name?.trim())
    .filter(Boolean);
  if (units.length > 0 || drivers.length > 0) {
    const title = units.join(" · ");
    tiles.push({
      key: "units",
      title: title ? capitalize(title) : (drivers.join(" · ") as string),
      sub: title ? drivers.join(" · ") || "No driver linked" : "No truck or trailer linked",
      href: null,
      warn: false,
    });
  }
  return tiles;
};

const yesNo = (value: boolean | null | undefined): string =>
  value === true ? "Yes" : value === false ? "No" : "—";

/** The report's channel, when the server sends no `report_line` of its own (BAC-491). */
const REPORTED_VIA: Record<string, string> = {
  web: "Web",
  fmcsa: "FMCSA",
  driver_app: "Driver app",
};

/**
 * How the crash came in (BAC-491): the server's `report_line` ("Web · Oct 2",
 * "FMCSA · posted Oct 16") with who reported it; a row from before the field
 * reads its channel and when the report reached us, else the record's
 * `source_line` as before.
 */
export const cameInLine = (
  crash: Pick<
    CrashDetail,
    "report_line" | "reported_via" | "reported_at" | "reported_by" | "source_line"
  >,
): string => {
  const via = crash.reported_via?.trim();
  const line =
    crash.report_line?.trim() ||
    (via
      ? [
          REPORTED_VIA[via] ?? via.charAt(0).toUpperCase() + via.slice(1).replace(/_/g, " "),
          crash.reported_at ? formatDateTime(crash.reported_at) : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : null);
  const by = crash.reported_by?.name?.trim();
  return (
    [line, line && by ? `by ${by}` : null].filter(Boolean).join(" · ") ||
    crash.source_line?.trim() ||
    "—"
  );
};

/**
 * Crash info's "File owner": the crash file's `owner` (the server falls back to
 * the first matter's owner), else its "File owner" stakeholder — the same name
 * the file page's Stakeholders card shows, so an imported crash whose owner was
 * added by hand doesn't read "—" here.
 */
export const crashFileOwner = (
  file: Pick<IncidentFileRead, "owner" | "parties"> | null | undefined,
): string | null => {
  const owner = file?.owner?.label?.trim();
  if (owner) return owner;
  const party = file?.parties?.find((p) => p.role === "file_owner" && p.name?.trim());
  return party?.name?.trim() ?? null;
};

/**
 * Crash info's name: value rows (Figma 6159:96935). "File owner" is the crash
 * file's (`GET …/file` → `owner`); "How it came in" is `cameInLine`.
 */
export const crashInfoRows = (
  crash: Pick<
    CrashDetail,
    | "report_number"
    | "police_report_number"
    | "occurred_on"
    | "occurred_time"
    | "location"
    | "city"
    | "state"
    | "in_construction_work_zone"
    | "reporting_agency"
    | "vehicles_involved"
    | "injuries"
    | "fatalities"
    | "towaway"
    | "hazmat_release"
    | "driver_cited"
    | "on_fmcsa_line"
    | "source_line"
    | "report_line"
    | "reported_via"
    | "reported_at"
    | "reported_by"
    | "timezone_abbr"
    | "recordable"
  >,
  fileOwner: string | null | undefined,
): { label: string; value: string }[] => {
  const day = formatCrashDay(crash.occurred_on);
  const clock = formatClockTime(crash.occurred_time);
  // "1:20 AM CDT" — the zone where the crash happened (handoff 40).
  const zone = crash.timezone_abbr?.trim();
  const time = clock && zone ? `${clock} ${zone}` : clock;
  const rows = [
    {
      label: "Report number",
      value: crash.report_number?.trim() || crash.police_report_number?.trim() || "—",
    },
    { label: "Date and time", value: day === "—" ? "—" : `${day}${time ? `, ${time}` : ""}` },
    { label: "Where", value: crashWhere(crash) ?? "—" },
    { label: "Work zone", value: yesNo(crash.in_construction_work_zone) },
    { label: "Reporting agency", value: crash.reporting_agency?.trim() || "—" },
    {
      label: "Vehicles involved",
      value: crash.vehicles_involved ? String(crash.vehicles_involved) : "—",
    },
    { label: "Injuries · fatalities", value: `${crash.injuries ?? 0} · ${crash.fatalities ?? 0}` },
    { label: "Towed", value: yesNo(crash.towaway) },
    { label: "Hazmat released", value: yesNo(crash.hazmat_release) },
    { label: "Driver ticketed", value: driverCitedLabel(crash.driver_cited) },
    { label: "On FMCSA", value: crash.on_fmcsa_line?.trim() || "—" },
    { label: "How it came in", value: cameInLine(crash) },
    { label: "File owner", value: fileOwner?.trim() || "—" },
  ];
  // An incident is below FMCSA's threshold: "On FMCSA" doesn't apply.
  return crash.recordable === false ? rows.filter((row) => row.label !== "On FMCSA") : rows;
};

/**
 * The Location card's lines: the 390.15(b)(1) place (handoff 40 `place`, "I-40,
 * TN" while no town is known) — else the road or the town — then why the
 * place differs from FMCSA's record (`place_note`), else the road's town and
 * the day; "approximate" when the pin was looked up from the address
 * (`geo_source: geocoded`). The whole for Copy.
 */
export const crashLocation = (
  crash: Pick<
    CrashDetail,
    "location" | "city" | "state" | "occurred_on" | "place" | "place_note" | "geo_source"
  >,
): { line: string; sub: string | null; copy: string } => {
  const town = crash.city?.trim() ? crashPlace(crash) : crash.state?.trim() || null;
  const road = crash.location?.trim() || null;
  const place = crash.place?.trim() || null;
  const day = formatCrashDay(crash.occurred_on);
  const line = place ?? road ?? town ?? "No place reported";
  const fallbackSub = [
    place ? (road && !place.includes(road) ? road : null) : road ? town : null,
    day === "—" ? null : day,
  ]
    .filter(Boolean)
    .join(" · ");
  const sub =
    [
      crash.place_note?.trim() || fallbackSub || null,
      crash.geo_source === "geocoded" ? "approximate pin" : null,
    ]
      .filter(Boolean)
      .join(" · ") || null;
  const copy =
    place && road && !place.includes(road)
      ? `${road}, ${place}`
      : (place ?? ([road, town].filter(Boolean).join(", ") || line));
  return { line, sub, copy };
};

/** How the driver was linked (`link_method`), as the rail's "matched by …" words. */
const LINK_METHOD_WORDS: Record<string, string> = {
  dispatch: "matched by dispatch",
  truck_assignment: "matched by the truck assignment",
  eld_log: "matched by ELD log",
  vin: "matched by VIN",
  plate: "matched by plate",
  report: "from the report",
};

/**
 * How the driver was linked: "matched by dispatch", "matched by the truck
 * assignment", "set by Mike Torres" (`link_method`, `linked_by` — handoff
 * 40). Null when nothing says.
 */
export const driverLinkHow = (
  crash: Pick<CrashDetail, "link_method" | "linked_by">,
): string | null => {
  const method = crash.link_method?.trim();
  if (method === "manual") {
    const who = crash.linked_by?.how?.trim();
    return who ? `set by ${who}` : "set by hand";
  }
  if (method && LINK_METHOD_WORDS[method]) return LINK_METHOD_WORDS[method];
  const how = crash.linked_by?.how?.trim();
  if (!how) return null;
  return crash.linked_by?.method?.trim().toLowerCase() === "manual"
    ? `set by ${how}`
    : `matched by ${how.toLowerCase()}`;
};

/** One row of the rail's Driver and equipment card. */
export interface CrashUnitRow {
  key: "driver" | "second_driver" | "truck" | "trailer" | "load";
  label: string;
  /** The name or number; null = nothing linked. */
  value: string | null;
  /** How it was matched ("matched by dispatch"), when the server says. */
  how: string | null;
  href: string | null;
}

/**
 * Driver and equipment (FRONTEND-322 #2): the driver, the second driver, the
 * truck, the trailer and the load, each linked to its page, with how the
 * driver was matched. The server sends no match method for the truck and the
 * trailer (only the driver's `link_method`), so they carry none. The second
 * driver and the load show only when set.
 */
export const crashUnitRows = (
  crash: Pick<
    CrashDetail,
    "driver" | "second_driver" | "truck" | "trailer" | "load" | "link_method" | "linked_by"
  >,
): CrashUnitRow[] => {
  const rows: CrashUnitRow[] = [
    {
      key: "driver",
      label: "Driver",
      value: crash.driver?.full_name?.trim() || null,
      how: crash.driver ? driverLinkHow(crash) : null,
      href: crash.driver ? `/hr/drivers/${crash.driver.uuid}` : null,
    },
  ];
  if (crash.second_driver)
    rows.push({
      key: "second_driver",
      label: "Second driver",
      value: crash.second_driver.full_name?.trim() || "—",
      how: null,
      href: `/hr/drivers/${crash.second_driver.uuid}`,
    });
  rows.push(
    {
      key: "truck",
      label: "Truck",
      value: crash.truck ? crash.truck.truck_number?.trim() || "—" : null,
      how: null,
      href: crash.truck ? `/fleet/trucks/${crash.truck.uuid}` : null,
    },
    {
      key: "trailer",
      label: "Trailer",
      value: crash.trailer ? crash.trailer.trailer_number?.trim() || "—" : null,
      how: null,
      href: crash.trailer ? `/fleet/trailers/${crash.trailer.uuid}` : null,
    },
  );
  if (crash.load)
    rows.push({
      key: "load",
      label: "Load",
      value: crash.load.load_number?.trim() || "—",
      how: null,
      href: `/loads/${crash.load.uuid}`,
    });
  return rows;
};

/** A matter of the crash file as the Main tab's Crash file card lists it. */
export interface CrashMatterRow {
  key: string;
  number: string | null;
  title: string;
  amount: string;
  stage: string | null;
  href: string;
  closed: boolean;
}

/**
 * The Crash file card (FRONTEND-322 #2): each matter of the crash file — its
 * number, title, amount (points on a dispute, else the money, else "Not
 * stated") and the stage it is at ("Closed" once it is).
 */
export const crashMatterRows = (
  matters: readonly Pick<
    MatterRead,
    | "uuid"
    | "number"
    | "title"
    | "kind_label"
    | "amount"
    | "stages"
    | "current_index"
    | "status"
    | "link"
  >[],
): CrashMatterRow[] =>
  matters.map((matter) => {
    const points = matter.amount?.points;
    const value = matter.amount?.value;
    const amount =
      points !== null && points !== undefined
        ? `${points} ${points === 1 ? "point" : "points"}`
        : value !== null && value !== undefined && value !== ""
          ? formatMoney(value)
          : matter.amount?.label?.trim() || "Not stated";
    const closed = matter.status === "closed";
    return {
      key: matter.uuid,
      number: matter.number?.trim() || null,
      title: matter.title?.trim() || matter.kind_label,
      amount,
      stage: closed ? "Closed" : matter.stages[matter.current_index]?.name?.trim() || null,
      href: matter.link,
      closed,
    };
  });

/** What a Next action item's button does. */
export type NextActionKind = "record_test" | "answer_ticket" | null;

/**
 * Next action (Figma 6163:97269): the server's urgent items (`open_items`),
 * each with the button that settles it — Record why on a test past its stop
 * time, Answer on the ticket. They clear themselves once done, so there is no
 * Mark done (plan Q4).
 */
export const nextActions = (
  items: readonly OpenItem[],
  tests: readonly Pick<PostAccidentTestRead, "uuid">[],
  /**
   * The crash, for the ticket-unknown item (FRONTEND-322 #18): while the
   * server waits on the ticket and no item asks for it, "Find out whether …
   * was ticketed. The alcohol window closes at …" with Answer.
   */
  crash?: Parameters<typeof ticketUnknownAction>[0] | null,
  now: Date = new Date(),
): { key: string; text: string; kind: NextActionKind; testUuid: string | null }[] => {
  const actions = serverNextActions(items, tests);
  const ticketText =
    crash && !actions.some((action) => action.kind === "answer_ticket")
      ? ticketUnknownAction(crash, now)
      : null;
  return ticketText
    ? [
        { key: "ticket_unknown", text: ticketText, kind: "answer_ticket", testUuid: null },
        ...actions,
      ]
    : actions;
};

const serverNextActions = (
  items: readonly OpenItem[],
  tests: readonly Pick<PostAccidentTestRead, "uuid">[],
): { key: string; text: string; kind: NextActionKind; testUuid: string | null }[] =>
  items.map((item) => {
    const test = item.test_uuid ? tests.find((t) => t.uuid === item.test_uuid) : undefined;
    const kind: NextActionKind =
      item.code === "not_done_reason_needed" && test
        ? "record_test"
        : item.code === "ticket_not_confirmed"
          ? "answer_ticket"
          : null;
    return {
      key: `${item.code}-${item.test_uuid ?? ""}`,
      text: item.text,
      kind,
      testUuid: test?.uuid ?? null,
    };
  });

const CLOCK = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const clockOf = (value: string | null | undefined): string | null => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? CLOCK.format(date) : null;
};

/** The server's delivery words (`sent` / `failed` / `skipped`) as the card says them. */
const DELIVERY: Record<string, string> = {
  sent: "delivered",
  failed: "failed",
  skipped: "skipped",
};

/** Why paging started (a page's `test_reason`, BAC-492), as the footnote's first sentence. */
const TEST_REASON: Record<string, string> = {
  fatality: "Paged because someone died.",
  injury_cited:
    "Paged because someone was treated away from the scene and the driver was ticketed.",
  towaway_cited: "Paged because a vehicle was towed and the driver was ticketed.",
};

/**
 * Under the pages (Figma 6166:97436): the server's sentence on why paging
 * started and how it ended (`pages_line`, BAC-492); for a crash from before
 * it, why from the pages' `test_reason`, then how paging escalates (backend
 * handoff 03: the next level every 15 minutes).
 */
export const pagesFootnote = (crash: Pick<CrashDetail, "pages_line" | "pages">): string => {
  const line = crash.pages_line?.trim();
  if (line) return line;
  const reason = (crash.pages ?? [])
    .map((page) => TEST_REASON[page.test_reason ?? ""])
    .find(Boolean);
  return [reason, "Rooler pages the next person every 15 minutes until someone acknowledges."]
    .filter(Boolean)
    .join(" ");
};

const deliveryText = (push: string | null, sms: string | null): string | null => {
  if (push && sms) return push === sms ? `push and SMS ${push}` : `push ${push} · SMS ${sms}`;
  if (push) return `push ${push}`;
  return sms ? `SMS ${sms}` : null;
};

/**
 * One page in Who was paged (Figma 6166:97485): the person, its state chip and
 * time — Acknowledged (green), Escalated (amber), Closed, or Waiting (red) —
 * and "Designated employer representative · paged … · push and SMS delivered".
 */
export const pageView = (
  page: CrashPageRead,
): {
  name: string;
  state: { label: string; tone: SafetyTone };
  time: string | null;
  line: string;
} => {
  const state: { label: string; tone: SafetyTone } = page.acknowledged_at
    ? { label: "Acknowledged", tone: "success" }
    : page.closed_at
      ? { label: "Closed", tone: "muted" }
      : page.escalated_at
        ? { label: "Escalated", tone: "warning" }
        : { label: "Waiting", tone: "danger" };
  const push = page.push_status ? (DELIVERY[page.push_status] ?? page.push_status) : null;
  const sms = page.sms_status ? (DELIVERY[page.sms_status] ?? page.sms_status) : null;
  return {
    name: page.user?.name?.trim() || "Unknown user",
    state,
    time: clockOf(page.acknowledged_at ?? page.escalated_at ?? page.closed_at),
    line: [
      pageLevelLabel(page.level, page.role),
      `paged ${formatDateTime(page.sent_at)}`,
      deliveryText(push, sms),
    ]
      .filter(Boolean)
      .join(" · "),
  };
};

/**
 * Who was paged's chip: Acknowledged once anyone has, Closed once every page is
 * closed (e.g. "Closed because every test was recorded", FRONTEND-322 #8), else
 * Waiting; none without pages.
 */
export const pagesChip = (
  pages: readonly (Pick<CrashPageRead, "acknowledged_at"> &
    Partial<Pick<CrashPageRead, "closed_at">>)[],
): { label: string; tone: SafetyTone } | null => {
  if (pages.length === 0) return null;
  if (pages.some((page) => page.acknowledged_at)) return { label: "Acknowledged", tone: "success" };
  if (pages.every((page) => page.closed_at)) return { label: "Closed", tone: "muted" };
  return { label: "Waiting", tone: "danger" };
};
