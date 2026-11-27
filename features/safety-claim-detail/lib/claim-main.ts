import {
  safetyDeadlinesChip,
  safetyDeadlineState,
  type SafetyDeadlineState,
} from "@/entities/safety/lib/deadlines";
import type { SafetyTone } from "@/entities/safety/model/tone";
import type { SafetyFigureCard, SafetyLinkTile } from "@/entities/safety/model/record-main";
import type {
  ClaimDetailRead,
  ClaimPaymentRead,
  ClaimTaskRead,
  DeadlineRead,
  DriverShareRead,
  IncidentFileRead,
} from "@/shared/api/generated/models";
import { formatMoney } from "@/shared/lib/format";

import {
  claimantName,
  formatSignedMoney,
  isClaimClosed,
  policyKindLabel,
  sentenceCase,
} from "./claim-labels";
import { stageTasks } from "./claim-tasks";
import {
  formatIncidentWhen,
  formatLongDate,
  formatShortDate,
  parseClaimDate,
  timestampToDay,
} from "./dates";
import { toStageState } from "./stage-bar";

/*
 * What the Main tab (Figma 5928:96245) reads off the claim. Everything here is
 * the claim's own data; a line the claim can't back is left out, never filled
 * with the frame's sample text.
 */

export type MoneyCard = SafetyFigureCard;

const amount = (value: string | number | null | undefined): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

/** "Oct 9" this year, "Oct 9, 2025" before it. */
export const dayLabel = (value: string | null | undefined, now: Date = new Date()): string => {
  const date = parseClaimDate(value);
  if (!date) return "";
  return date.getFullYear() === now.getFullYear() ? formatShortDate(value) : formatLongDate(value);
};

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** The money card whose value is a count of days, not dollars. */
const DAY_CARDS = new Set(["days_away"]);

/**
 * The money strip (BAC-563 #11): the backend's four cards for the claim's
 * kind — recovery, against us, driver injury, own loss — as sent. A value it
 * can't show (null: nothing yet, or a comp figure without medical access)
 * reads "—"; "Days away from work" is a count of days.
 */
export const moneyCards = (claim: Pick<ClaimDetailRead, "money_cards">): MoneyCard[] =>
  (claim.money_cards?.cards ?? []).map((card) => {
    const value = card.value;
    const shown =
      value === null || value === undefined || !Number.isFinite(Number(value))
        ? "—"
        : DAY_CARDS.has(card.key)
          ? plural(Number(value), "day")
          : formatSignedMoney(value);
    return { label: card.label, value: shown, sub: card.sub?.trim() ?? "" };
  });

/** "just now", "5 minutes ago", "3 hours ago", "2 days ago". */
export const timeAgo = (value: string | null | undefined, now: Date = new Date()): string => {
  const at = value ? new Date(value) : null;
  if (!at || Number.isNaN(at.getTime())) return "";
  const minutes = Math.floor((now.getTime() - at.getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${plural(minutes, "minute")} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${plural(hours, "hour")} ago`;
  return `${plural(Math.floor(hours / 24), "day")} ago`;
};

/**
 * Under "What happened" (BAC-563 #10): "Written by AI 5 minutes ago from 4
 * activity entries and 2 documents. Check it before relying on it." Null
 * without a stored text or the time it was written from.
 */
export const whatHappenedCaption = (
  whatHappened: ClaimDetailRead["what_happened"],
  now: Date = new Date(),
): string | null => {
  if (!whatHappened?.text?.trim() || !whatHappened.generated_at) return null;
  const ago = timeAgo(whatHappened.generated_at, now);
  const activities = whatHappened.source_counts?.activities ?? 0;
  const documents = whatHappened.source_counts?.documents ?? 0;
  return `Written by AI ${ago} from ${plural(activities, "activity entry", "activity entries")} and ${plural(documents, "document")}. Check it before relying on it.`;
};

export interface ClaimOutcomeView {
  /** "Paid in full · $1,840.00 to Test Shipper DC · no signed release". */
  line: string;
  /** "Closed Nov 3". */
  chip: string;
  /** The stages skipped on the way, and why. */
  skipped: { key: string; name: string; reason: string }[];
}

/** The latest payment of a direction: its counterparty names who was paid (or paid us). */
const lastCounterparty = (claim: ClaimDetailRead, direction: "in" | "out"): string | null =>
  (claim.payments ?? [])
    .filter((p) => p.direction === direction)
    .reduce<ClaimPaymentRead | null>(
      (latest, p) => (!latest || p.paid_on >= latest.paid_on ? p : latest),
      null,
    )
    ?.counterparty?.trim() || null;

/**
 * A closed claim's outcome card (FRONTEND-320 #12), in place of Where it
 * stands: the outcome, the money that moved and to (or from) whom, the
 * release; then each skipped stage with its reason.
 */
export const claimOutcome = (claim: ClaimDetailRead, now: Date = new Date()): ClaimOutcomeView => {
  const outcome = claim.outcome ?? null;
  const recovery = claim.direction === "recovery";
  const moved = amount(recovery ? claim.financials?.received : claim.financials?.paid_out);
  const party = lastCounterparty(claim, recovery ? "in" : "out");
  const money =
    moved > 0
      ? `${formatMoney(moved)}${party ? ` ${recovery ? "from" : "to"} ${party}` : ""}`
      : null;
  const release = outcome
    ? outcome.release_signed
      ? "signed release"
      : "no signed release"
    : null;
  const label =
    outcome?.label?.trim() || sentenceCase(claim.outcome_result) || "Closed, no outcome noted";
  const closed = dayLabel(claim.closed_at, now);
  return {
    line: [label, money, release].filter(Boolean).join(" · "),
    chip: closed ? `Closed ${closed}` : "Closed",
    skipped: (claim.stages ?? [])
      .filter((s) => toStageState(s) === "skipped")
      .sort((a, b) => a.position - b.position)
      .map((s) => ({
        key: s.uuid,
        name: s.name,
        reason: s.skipped_reason?.trim() || "No reason given",
      })),
  };
};

/** The What happened pill for the claim's direction; null for an older claim without one. */
export const directionPill = (
  direction: string | null | undefined,
): { label: string; tone: SafetyTone } | null => {
  if (direction === "recovery") return { label: "We’re recovering", tone: "success" };
  if (direction === "against_us") return { label: "Claim against us", tone: "warning" };
  if (direction === "own") return { label: "Our loss", tone: "muted" };
  return null;
};

const FILE_KIND_LABELS: Record<string, string> = {
  crash: "crash file",
  cargo: "cargo file",
  injury: "injury file",
};

/**
 * "Incident Oct 2, 2026, 1:20 AM · I-40 W near Cookeville, TN · claim opened
 * Oct 9 from the crash file" — each part only when the claim has it.
 */
export const incidentLine = (claim: ClaimDetailRead, now: Date = new Date()): string => {
  const when = formatIncidentWhen(claim.incident_date);
  const opened = dayLabel(claim.created_at, now);
  const fileKind = claim.incident?.file_kind;
  const file = claim.incident_file_uuid
    ? (FILE_KIND_LABELS[fileKind ?? ""] ?? "incident file")
    : null;
  return [
    when ? `Incident ${when}` : null,
    claim.full_address?.trim() || null,
    opened ? `claim opened ${opened}${file ? ` from the ${file}` : ""}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
};

/** The claim's kind for the What happened pill ("Physical damage"); null when unset. */
export const claimKindPill = (claimType: string | null | undefined): string | null =>
  sentenceCase(claimType) || null;

export interface ClaimStanding {
  /** "Stage 4 of 6", "Closed"; null with no stage in progress. */
  chip: string | null;
  /** "Recovery, since Oct 12". */
  stageLine: string;
  done: number;
  total: number;
  /** The stage's open tasks, in their order. */
  open: ClaimTaskRead[];
}

/**
 * Where it stands (Figma 5949:97693): the current stage's place among the
 * numbered stages, since when, and its tasks — the Tasks board's own scope
 * (`stageTasks`), so the counts match what Open tasks shows.
 */
export const claimStanding = (
  claim: ClaimDetailRead,
  tasks: readonly ClaimTaskRead[],
  { canCharge, now = new Date() }: { canCharge: boolean; now?: Date },
): ClaimStanding => {
  if (isClaimClosed(claim)) {
    const closed = dayLabel(claim.closed_at, now);
    return {
      chip: "Closed",
      stageLine: closed ? `Closed ${closed}` : "Closed",
      done: 0,
      total: 0,
      open: [],
    };
  }
  const stages = claim.stages ?? [];
  const current = stages.find((s) => toStageState(s) === "current") ?? null;
  const numbered = stages.filter((s) => s.number != null).length;
  const scoped = stageTasks(tasks, current?.uuid ?? "", { isCurrent: true, canCharge });
  const done = scoped.filter((t) => t.done_at).length;
  const since = dayLabel(current?.entered_at, now);
  return {
    chip: current?.number != null && numbered > 0 ? `Stage ${current.number} of ${numbered}` : null,
    stageLine: current
      ? `${current.name}${since ? `, since ${since}` : ""}`
      : "No stage in progress",
    done,
    total: scoped.length,
    open: scoped.filter((t) => !t.done_at),
  };
};

export type DeadlineState = SafetyDeadlineState;

/**
 * A row the panel puts a button on: the follow-up (Mark done, Change), the
 * suit deadline (Enter the date), a driver injury's open OSHA 300 log row
 * (Enter it on the log) and its light duty end (Record work status).
 */
export type DeadlineAction = "follow_up" | "suit" | "osha_log" | "work_status";

/** The overview rows that open a driver injury form while they're open. */
const OVERVIEW_ACTIONS: Partial<Record<string, DeadlineAction>> = {
  osha_log: "osha_log",
  light_duty: "work_status",
};

export interface DeadlineRow {
  key: string;
  title: string;
  sub: string;
  /** YYYY-MM-DD; "" for a row without a day. */
  day: string;
  state: DeadlineState;
  /** The dot's tone when the state's isn't the row's: green for a decision already taken. */
  dot?: SafetyTone;
  /** The right-hand pill ("Not entered", "Not needed", "Filed late"). */
  pill?: { label: string; tone: SafetyTone } | null;
  action?: DeadlineAction;
}

/** What the Deadlines panel reads besides the claim. */
export interface ClaimDeadlineSources {
  /** The claim's incident file — its fault decision and due day (BAC-472). */
  file?: IncidentFileRead | null;
  /**
   * The overview's own rows (`GET …/overview` `deadlines`): the suit deadline
   * not entered yet (worded with the party to sue), and a driver injury's
   * OSHA log, OSHA report and light duty.
   */
  overview?: readonly DeadlineRead[] | null;
  now?: Date;
}

/** Whole days from one calendar day to another; null when either is missing. */
const daysBetween = (
  from: string | null | undefined,
  to: string | null | undefined,
): number | null => {
  const a = parseClaimDate(from);
  const b = parseClaimDate(to);
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
};

export interface ClaimDeadlines {
  rows: DeadlineRow[];
  chip: { label: string; tone: SafetyTone } | null;
}

const NEXT_ACTION_TITLES: Record<string, string> = {
  follow_up: "Follow-up",
  task: "Task due",
  cargo_clock: "Cargo claim deadline",
};

const LETTER_TITLES: Record<string, string> = {
  acknowledgment: "Send the acknowledgment",
  status: "Send the status letter",
  recovery_demand: "Send the demand letter",
};

/** The overview rows the page takes as the backend words them. */
const OVERVIEW_KEYS = new Set(["osha_log", "osha_report", "light_duty"]);

/** Recovery claims and liability claims (by kind) ask for the suit deadline (BAC-563 #26). */
const suitDeadlineApplies = (claim: ClaimDetailRead): boolean =>
  claim.direction === "recovery" || claim.claim_type === "auto_liability";

const SUIT_LINE = (party: string) =>
  `Counsel gives the last day to sue ${party}. Rooler doesn't work out state limits.`;

/**
 * Deadlines (Figma 5949:97268): the dated things the claim must meet, soonest
 * first — the next action (a follow-up, a task's due date or the cargo
 * clock), every letter still to send, a cargo claim's 49 CFR 370 clock
 * (Acknowledge by, Decide by, each status letter, Filed late), the suit
 * deadline counsel gave until a lawsuit is filed ("Suit deadline not
 * entered" before it is, on the claims that ask), a driver injury's OSHA
 * rows and light duty end as the overview words them, the fault decision on
 * the incident file ("30 days after the incident"; a green row once decided,
 * BAC-472) and the claim's outside contact clock (BAC-475). Done rows (green)
 * follow the open ones. The chip is the worst of the open rows (and of the
 * cargo clock's own chip): Late, Due soon, else On time. A closed claim has
 * none.
 */
export const claimDeadlines = (
  claim: ClaimDetailRead,
  { file = null, overview = null, now = new Date() }: ClaimDeadlineSources = {},
): ClaimDeadlines => {
  if (isClaimClosed(claim)) return { rows: [], chip: null };
  const stateOf = (day: string): DeadlineState => safetyDeadlineState(day, now);
  const row = (key: string, title: string, day: string, sub: string): DeadlineRow => ({
    key,
    title,
    day,
    sub: [dayLabel(day, now), sub].filter(Boolean).join(" · "),
    state: stateOf(day),
  });

  const rows: DeadlineRow[] = [];
  const done: DeadlineRow[] = [];
  const doneRow = (key: string, title: string, day: string, sub: string): DeadlineRow => ({
    key,
    title,
    day,
    sub,
    state: "ok",
    dot: "success",
  });

  // A cargo claim's 370 clock (BAC-563 #5): its own rows stand for the
  // acknowledgment and status letters, so those letters aren't listed twice.
  const clock = claim.cargo_clock ?? null;
  const clockLetters = new Set(clock ? ["acknowledgment", "status"] : []);
  if (clock) {
    const ackBy = timestampToDay(clock.acknowledge_by);
    const acked = timestampToDay(clock.acknowledged_at);
    if (acked)
      done.push(
        doneRow(
          "cargo-ack",
          "Acknowledge by",
          ackBy || acked,
          `Acknowledged ${dayLabel(acked, now)} (49 CFR 370.5).`,
        ),
      );
    else if (ackBy)
      rows.push(
        row(
          "cargo-ack",
          "Acknowledge by",
          ackBy,
          "In writing, within 30 days of receipt (49 CFR 370.5)",
        ),
      );

    const decideBy = timestampToDay(clock.decide_by);
    const decided = timestampToDay(clock.decided_at) || timestampToDay(clock.declined_at);
    if (decided)
      done.push(
        doneRow(
          "cargo-decide",
          "Decide by",
          decideBy || decided,
          `Decided ${dayLabel(decided, now)} (49 CFR 370.9).`,
        ),
      );
    else if (decideBy)
      rows.push(
        row(
          "cargo-decide",
          "Decide by",
          decideBy,
          "Pay, decline or make a firm offer within 120 days (49 CFR 370.9)",
        ),
      );

    const letters = (clock.status_letters ?? []).filter((l) => !l.sent_on && l.due_on);
    for (const letter of letters)
      rows.push(
        row(
          `cargo-status-${letter.uuid}`,
          "Status letter due",
          timestampToDay(letter.due_on),
          "Every 60 days while undecided (49 CFR 370.9(b))",
        ),
      );
    const nextLetter = timestampToDay(clock.next_status_letter_due);
    if (letters.length === 0 && nextLetter)
      rows.push(
        row(
          "cargo-status-next",
          "Status letter due",
          nextLetter,
          "Every 60 days while undecided (49 CFR 370.9(b))",
        ),
      );

    if (clock.filed_late)
      rows.push({
        key: "cargo-filed-late",
        title: "Filed late",
        day: "",
        sub: "The written claim came more than 9 months after delivery. Check the filing period on the bill of lading.",
        state: "ok",
        dot: "danger",
        pill: { label: "Filed late", tone: "danger" },
      });
  }

  const letters = (claim.letters ?? []).filter(
    (l) => !l.sent_on && l.due_on && !clockLetters.has(l.kind),
  );
  for (const letter of letters)
    rows.push(
      row(
        `letter-${letter.uuid}`,
        LETTER_TITLES[letter.kind] ?? "Send the letter",
        timestampToDay(letter.due_on),
        "",
      ),
    );

  const next = claim.next_action;
  const nextDay = timestampToDay(next?.date);
  // The cargo clock's next action is one of its own dates, already listed.
  const repeatsClock =
    next?.source === "cargo_clock" && (Boolean(clock) || rows.some((r) => r.day === nextDay));
  if (next && nextDay && !repeatsClock)
    rows.push({
      ...row(
        "next-action",
        NEXT_ACTION_TITLES[next.source ?? ""] ?? "Next action",
        nextDay,
        next.text?.trim() ?? "",
      ),
      ...(next.source === "follow_up" ? { action: "follow_up" as const } : {}),
    });

  if (!claim.lawsuit_filed_at) {
    if (claim.suit_deadline)
      rows.push({
        ...row(
          "suit",
          "Suit deadline",
          timestampToDay(claim.suit_deadline),
          "the date from counsel",
        ),
        action: "suit",
      });
    else {
      const pending = overview?.find((d) => d.key === "suit_deadline" && !d.due_on);
      if (pending || (!overview && suitDeadlineApplies(claim)))
        rows.push({
          key: "suit",
          title: pending?.title || "Suit deadline not entered",
          day: "",
          sub: pending?.line?.trim() || SUIT_LINE(claimantName(claim) ?? "the other side"),
          state: "soon",
          pill: { label: pending?.chip?.trim() || "Not entered", tone: "warning" },
          action: "suit",
        });
    }
  }

  // A driver injury's OSHA rows and light duty end, as the overview words them.
  for (const d of overview ?? []) {
    if (!OVERVIEW_KEYS.has(d.key)) continue;
    const day = timestampToDay(d.due_on);
    const line = d.line?.trim() ?? "";
    if (d.state === "done" || d.state === "not_needed") {
      done.push({
        ...doneRow(`overview-${d.key}`, d.title, day, line),
        pill: d.chip ? { label: d.chip, tone: "success" } : null,
      });
      continue;
    }
    const state: DeadlineState =
      d.state === "late" ? "late" : d.state === "due_soon" ? "soon" : day ? stateOf(day) : "soon";
    rows.push({
      key: `overview-${d.key}`,
      title: d.title,
      day,
      sub: [dayLabel(day, now), line].filter(Boolean).join(" · "),
      state,
      ...(day
        ? {}
        : { pill: { label: d.chip?.trim() || "Not entered", tone: "warning" as const } }),
      ...(OVERVIEW_ACTIONS[d.key] ? { action: OVERVIEW_ACTIONS[d.key] } : {}),
    });
  }

  // The fault decision (BAC-472): the incident file's due day while undecided,
  // a green row with the decision once taken — the frame's "30 days after the
  // incident. Decided: not at fault."
  const fault = file?.fault;
  if (fault?.asked && claim.claim_type !== "driver_injury") {
    const due = timestampToDay(fault.due_on);
    const incident = timestampToDay(claim.incident_date) || timestampToDay(file?.occurred_at);
    const days = daysBetween(incident, due);
    const after = days !== null ? `${days} days after the incident.` : null;
    if (fault.decision !== "undetermined") {
      done.push({
        key: "decide-fault",
        title: "Decide fault",
        day: due || timestampToDay(fault.decided_at),
        sub: [after, `Decided: ${fault.label.toLowerCase()}.`].filter(Boolean).join(" "),
        state: "ok",
        dot: "success",
      });
    } else if (due) {
      rows.push({
        key: "decide-fault",
        title: "Decide fault",
        day: due,
        sub: after ?? "Our fault decision on the incident file.",
        state: fault.overdue ? "late" : stateOf(due),
      });
    }
  }

  // Follow-up (BAC-475): the backend's clock on outside contact — the last
  // call, email or sent letter, and the day Rooler flags the claim (the
  // company's no-contact period from that contact, else from the opening; a
  // scheduled follow-up can hold it). Null on a closed claim.
  const contactDue = timestampToDay(claim.contact_due_on);
  if (contactDue) {
    const last = claim.last_contact ?? null;
    // The backend counts from the contact's own calendar day (the timestamp's
    // date), not the viewer's: the same day it added the period to.
    const anchor = (last ? last.at : claim.created_at).slice(0, 10);
    const ago = daysBetween(anchor, timestampToDay(now.toISOString()));
    const agoLabel = ago === null ? "" : ago <= 0 ? "today" : `${plural(ago, "day")} ago`;
    const lastLine = last
      ? `Last: ${dayLabel(anchor, now)}, ${last.kind}${last.with ? ` with ${last.with}` : ""}${agoLabel ? `, ${agoLabel}` : ""}.`
      : "No contact yet.";
    const held = timestampToDay(claim.contact_held_until);
    const period = daysBetween(anchor, contactDue);
    const ruleLine = held
      ? `A follow-up holds the clock until ${dayLabel(held, now)}.`
      : period !== null && period > 0
        ? `Rooler flags a claim after ${plural(period, "day")} without contact.`
        : `Rooler flags it on ${dayLabel(contactDue, now)}.`;
    // A held clock can't flag before the hold ends: the row's day — and its
    // state — is the later of the two, as the backend's "not overdue" says.
    const flagDay = held && held > contactDue ? held : contactDue;
    // "Outside contact", the backend's word: "Follow-up" is the claim's own
    // next-action row (NEXT_ACTION_TITLES) and the two can sit side by side.
    rows.push({
      key: "outside-contact",
      title: "Outside contact",
      day: flagDay,
      sub: `${lastLine} ${ruleLine}`,
      state: stateOf(flagDay),
    });
  }

  const dayOf = (r: DeadlineRow) => r.day || "9999-12-31";
  rows.sort((a, b) => (dayOf(a) < dayOf(b) ? -1 : dayOf(a) > dayOf(b) ? 1 : 0));

  const cargo = claim.cargo_rules?.chip;
  const cargoState: DeadlineState | null =
    cargo === "late" ? "late" : cargo === "due_soon" ? "soon" : cargo === "on_time" ? "ok" : null;
  // Only dated rows judge the chip: a flag (Filed late) or a date not entered
  // yet keeps its amber dot but doesn't make the panel "Due soon".
  const judged = rows.filter((r) => r.day);
  const chip = safetyDeadlinesChip([
    ...judged.map((r) => r.state),
    ...(cargoState ? [cargoState] : []),
  ]);
  return { rows: [...rows, ...done], chip };
};

/**
 * Nothing scheduled at all — the Deadlines "No follow-up scheduled" line. The
 * claim stores only its earliest next action (a follow-up, a task's due date
 * or the cargo clock), so a follow-up behind an earlier task can't be told
 * apart; only a claim with no next action surely has none.
 */
export const hasNoFollowUp = (
  claim: Pick<ClaimDetailRead, "next_action" | "next_action_date">,
): boolean => !claim.next_action?.date && !claim.next_action_date;

/**
 * Fault and coverage's Coverage line (Figma 5949:97678): the policy's kind and
 * deductible, then whether it was filed with the insurer — "Physical damage,
 * $5,000.00 deductible. Not filed: recovering from Briarwood first." The reason
 * is the typed one, else the one Rooler works out (BAC-473); none → "Not filed."
 */
export const coverageLine = (claim: ClaimDetailRead, now: Date = new Date()): string => {
  const insurance = claim.insurance;
  const policy = insurance?.policy;
  if (!policy) return "No policy on file for this kind of claim.";
  const deductible = insurance?.deductible
    ? `, ${formatMoney(insurance.deductible)} deductible`
    : "";
  const filedOn = dayLabel(insurance?.filed_at, now);
  const number = insurance?.insurer_claim_number;
  const reason = insurance?.not_filed_reason?.trim().replace(/\.$/, "");
  // Rooler's own reason for a below-deductible claim is "below the deductible" — said once.
  const saysBelow = Boolean(reason && /below the deductible/i.test(reason));
  const filed = insurance?.filed_at
    ? `Filed with ${policy.insurer_name}${filedOn ? ` ${filedOn}` : ""}${number ? ` as ${number}` : ""}.`
    : reason
      ? `Not filed: ${reason}.`
      : "Not filed.";
  const below = insurance?.below_deductible && !saysBelow ? " Below the deductible." : "";
  return `${policyKindLabel(policy.kind)}${deductible}. ${filed}${below}`;
};

/**
 * Driver's share (Figma 5949:97681; BAC-563 #27): the backend's line —
 * "Proposed $500.00: our cost $6,850.00, up to the $500.00 auto liability
 * deductible", "Proposed once the claim has a cost", "None: not at fault",
 * "None until fault is decided" — from the overview, else the claim's
 * `charge_cap`. Neither (an older read): what was charged, or "None".
 */
export const driverShareLine = (claim: ClaimDetailRead, overviewLine?: string | null): string => {
  const line = overviewLine?.trim() || claim.charge_cap?.share_line?.trim();
  if (line) return line;
  const charged = claim.financials?.charged_to_driver;
  if (amount(charged) <= 0) return "None";
  const driver = claim.first_driver?.full_name;
  return `${formatMoney(charged)}${driver ? ` from ${driver}` : ""}`;
};

/**
 * Under Driver's share: the incident file's own numbers for the claim's
 * coverage (`GET …/driver-share`, the file page's): "Incident file: our cost
 * $6,850.00, cap $500.00, approved $0.00". Null when the file has none for it.
 */
export const fileShareLine = (
  claim: Pick<ClaimDetailRead, "coverage_kind">,
  share: DriverShareRead | null | undefined,
): string | null => {
  const coverage = share?.coverages.find((c) => c.coverage_kind === claim.coverage_kind);
  if (!coverage) return null;
  // A negative cost is money in beating money out — Driver's share already says so above.
  if (amount(coverage.company_cost) < 0) return null;
  return `Incident file: our cost ${formatMoney(amount(coverage.company_cost))}, cap ${formatMoney(amount(coverage.cap))}, approved ${formatMoney(amount(coverage.approved))}`;
};

export type LinkedTile = SafetyLinkTile;

/** Each linked record's page (all app-relative, scoped by `ScopedLink`). */
const LINK_PATHS: Record<string, (uuid: string) => string> = {
  incident_file: (uuid) => `/safety/incident-files/${uuid}`,
  claim: (uuid) => `/safety/claims/${uuid}`,
  dispute: (uuid) => `/safety/disputes/${uuid}`,
  truck: (uuid) => `/fleet/trucks/${uuid}`,
  trailer: (uuid) => `/fleet/trailers/${uuid}`,
  load: (uuid) => `/loads/${uuid}`,
};

const RECORD_STATUS: Record<string, string> = {
  ok: "On file",
  missing: "Missing",
  requested: "Requested, not received",
};

/**
 * Linked records (Figma 5949:97722; BAC-563 #13), as the backend lists them:
 * the incident file, its records (missing or requested in amber), the file's
 * other matters with their stage, then the truck, trailer and load — each
 * linking to its page. A record has no page of its own: it opens the file.
 * A driver injury adds the driver's file and Compliance.
 */
export const linkedTiles = (claim: ClaimDetailRead): LinkedTile[] => {
  const fileUuid = claim.incident_file_uuid ?? claim.incident?.file_uuid ?? null;
  const tiles: LinkedTile[] = (claim.linked_records ?? []).map((record, index) => {
    const uuid = record.link?.uuid ?? null;
    const type = record.link?.type ?? record.kind;
    const href =
      type === "incident_file_record"
        ? fileUuid
          ? LINK_PATHS.incident_file!(fileUuid)
          : null
        : uuid && LINK_PATHS[type]
          ? LINK_PATHS[type](uuid)
          : null;
    const warn =
      record.kind === "record" && (record.status === "missing" || record.status === "requested");
    const sub =
      record.kind === "incident_file"
        ? "This claim is one of its matters"
        : record.kind === "record"
          ? (RECORD_STATUS[record.status ?? ""] ?? "")
          : (record.stage?.trim() ?? "");
    return { key: `${record.kind}-${uuid ?? index}`, title: record.label, sub, href, warn };
  });

  if (claim.claim_type === "driver_injury") {
    const driver = claim.first_driver;
    if (driver)
      tiles.push({
        key: "driver-file",
        title: `Driver file · ${driver.full_name}`,
        sub: "Medical details stay out of the driver file",
        href: `/hr/drivers/${driver.uuid}`,
        warn: false,
      });
    tiles.push({
      key: "compliance",
      title: "Compliance",
      sub: "The medical exam block and dispatch",
      href: "/safety/compliance",
      warn: false,
    });
  }
  return tiles;
};

/** Neither a truck nor a driver on the claim: Linked records says so. */
export const missingUnits = (claim: ClaimDetailRead): boolean =>
  !claim.truck &&
  !claim.first_driver &&
  !(claim.linked_records ?? []).some((r) => r.kind === "truck");
