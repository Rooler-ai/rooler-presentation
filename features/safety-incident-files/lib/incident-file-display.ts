// The deep path keeps this unit-testable: the barrel drags hooks/realtime into the graph.
import { isSameDay, parseSafetyDate } from "@/entities/safety/lib/dates";
import type { SafetyTone } from "@/entities/safety";
import { formatMoney } from "@/shared/lib/format";
import type {
  Card,
  HoldItemRead,
  IncidentFileCard,
  IncidentFileRead,
  MatterAmount,
  MatterRead,
  RecordRead,
} from "@/shared/api/generated/models";

import { RECORD_GROUPS, type RecordGroupKey } from "../model/record-types";

const shortDateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

/** "Oct 2" — the page's `MMM d`; null for a missing or bad value. */
export const formatShortDate = (value: string | null | undefined): string | null => {
  const date = parseSafetyDate(value);
  return date ? shortDateFormatter.format(date) : null;
};

/** The activity column: "Today" or "Oct 2" ("" when there is no date). */
export const formatActivityWhen = (value: string | null | undefined, now = new Date()): string => {
  const date = parseSafetyDate(value);
  if (!date) return "";
  return isSameDay(date, now) ? "Today" : shortDateFormatter.format(date);
};

/**
 * The file's kind: the head's pill and the list's Kind column. Every row is an
 * incident file, so an "other" (or unknown) kind reads as plain "Other".
 */
export const fileKindLabel = (kind: string): string => {
  switch (kind) {
    case "crash":
      return "Crash file";
    case "cargo":
      return "Cargo file";
    case "injury":
      return "Injury file";
    default:
      return "Other";
  }
};

/**
 * A summary card's figure: the server's `label` ("Not stated", "Hidden") in
 * place of the value whenever it sends one, else money as money.
 */
export const cardValueText = (card: Card, kind: SummaryCardFormat): string => {
  const label = card.label?.trim();
  if (label) return label;
  const value = card.value;
  if (value === null || value === undefined || value === "") return "—";
  if (kind === "money" && (typeof value === "string" || typeof value === "number")) {
    return formatMoney(value);
  }
  return String(value);
};

export type SummaryCardFormat = "count" | "money" | "text";

const MONEY_CARD_KEYS = new Set([
  "claimed_against",
  "paid_out",
  "recovering",
  "comp_medical",
  "our_cost",
  "salvage_received",
]);
const COUNT_CARD_KEYS = new Set(["open_matters", "days_away"]);

/** How a `card_list` card's value reads: money, a count, or text (the legal hold, unknown keys). */
export const summaryCardFormat = (key: string): SummaryCardFormat => {
  if (MONEY_CARD_KEYS.has(key)) return "money";
  if (COUNT_CARD_KEYS.has(key)) return "count";
  return "text";
};

/**
 * The card's figure colour: an unstated claim against you in red, what you're
 * recovering in green, any other card in the warning tone when it warns.
 */
export const summaryCardTone = (card: Pick<IncidentFileCard, "key" | "warn">): SafetyTone => {
  if (card.key === "claimed_against") return card.warn ? "danger" : "neutral";
  if (card.key === "recovering") return "success";
  return card.warn ? "warning" : "neutral";
};

const LEGACY_CARD_TITLES = [
  ["open_matters", "Open matters"],
  ["claimed_against", "Claimed against you"],
  ["paid_out", "Paid out"],
  ["recovering", "You’re recovering"],
  ["legal_hold", "Legal hold"],
] as const;

/**
 * The file's summary cards, in order: the server's `card_list` for the file's
 * kind; the old five from `cards` only when the list is missing or empty.
 */
export const fileSummaryCards = (
  file: Pick<IncidentFileRead, "card_list" | "cards">,
): IncidentFileCard[] => {
  if (file.card_list && file.card_list.length > 0) return file.card_list;
  return LEGACY_CARD_TITLES.map(([key, title]) => ({ ...file.cards[key], key, title }));
};

/** The file's one-sentence intro under its line, by kind. */
export const fileIntroText = (file: Pick<IncidentFileRead, "kind" | "load">): string => {
  switch (file.kind) {
    case "crash":
      return "Every claim and review that comes out of this crash, the records behind them, and who is involved.";
    case "injury":
      return "Your driver’s injury: the claim, the records and who is involved.";
    case "cargo": {
      const load = file.load?.label?.trim();
      return load
        ? `Every claim on load ${load}, the records behind it and who is involved.`
        : "Every claim in this file, the records behind it and who is involved.";
    }
    default:
      return "Every claim from this incident, the records behind it and who is involved.";
  }
};

export interface RecordGroup {
  key: RecordGroupKey;
  label: string;
  records: RecordRead[];
}

/** The records under their group headings (Police or crash report … Other), empty groups left out. */
export const groupRecords = (records: RecordRead[]): RecordGroup[] => {
  const groupOf = new Map<string, RecordGroupKey>();
  for (const group of RECORD_GROUPS) for (const type of group.types) groupOf.set(type, group.key);
  return RECORD_GROUPS.map((group) => ({
    key: group.key,
    label: group.label,
    records: records.filter((record) => (groupOf.get(record.type) ?? "other") === group.key),
  })).filter((group) => group.records.length > 0);
};

/** What the file package's response headers report beside the ZIP. */
export interface PackageHeaderCounts {
  /** `X-Records-Skipped`: documents that couldn't be read from storage. */
  recordsSkipped: number;
  /** `X-Medical-Withheld`: medical documents left out for this caller. */
  medicalWithheld: number;
}

/** Reads the package's counts from response headers (any case); 0 when absent or not a number. */
export const readPackageHeaderCounts = (headers: unknown): PackageHeaderCounts => {
  const read = (name: string): number => {
    if (typeof headers !== "object" || headers === null) return 0;
    const record = headers as Record<string, unknown>;
    const key = Object.keys(record).find((k) => k.toLowerCase() === name);
    const raw = key === undefined ? undefined : record[key];
    const parsed = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  };
  return {
    recordsSkipped: read("x-records-skipped"),
    medicalWithheld: read("x-medical-withheld"),
  };
};

/**
 * The toast after "Download the file": a warning when documents were skipped
 * ("Downloaded. 2 documents couldn't be included; the summary lists them."),
 * else the success line; either way "Medical documents were left out." when
 * the caller didn't get them.
 */
export const packageDownloadToast = (
  counts: PackageHeaderCounts,
  successText: string,
): { tone: "success" | "warning"; text: string } => {
  const medical = counts.medicalWithheld > 0 ? " Medical documents were left out." : "";
  if (counts.recordsSkipped > 0) {
    const n = counts.recordsSkipped;
    return {
      tone: "warning",
      text: `Downloaded. ${n} ${n === 1 ? "document" : "documents"} couldn’t be included; the summary lists them.${medical}`,
    };
  }
  if (!medical) return { tone: "success", text: successText };
  const sentence = /[.!?]$/.test(successText) ? successText : `${successText}.`;
  return { tone: "success", text: `${sentence}${medical}` };
};

/**
 * Matter direction / template chip → the outline chip's text colour (Figma
 * 6184:100187, 6184:100828): what is claimed from you in red, your own
 * equipment in blue, a recovery in green, the rest grey.
 */
export const directionTone = (direction: string | null | undefined): SafetyTone => {
  switch (direction) {
    case "Against you":
    case "Your driver":
    case "Shipper’s claim":
    case "Shipper's claim":
    case "Court":
      return "danger";
    case "Recovery":
      return "success";
    case "Your equipment":
      return "info";
    case "Safety record":
    default:
      return "muted";
  }
};

export interface MatterAmountDisplay {
  value: string;
  sub: string | null;
  tone: SafetyTone | "secondary";
}

/**
 * The matter card's right-hand figure. A dispute sends `{points, label: "6 points
 * at stake"}`: shown as "6 points" over "at stake". A claim with no amount is
 * "Not stated" (never $0) over the server's label.
 */
export const matterAmountDisplay = (
  amount: MatterAmount,
  direction: string | null | undefined,
): MatterAmountDisplay => {
  const label = amount.label?.trim() || null;
  if (amount.points !== null && amount.points !== undefined) {
    const value = `${amount.points} ${amount.points === 1 ? "point" : "points"}`;
    const sub = label ? label.replace(/^[\d.,]+\s+points?\s*/i, "").trim() || null : null;
    return { value, sub, tone: "warning" };
  }
  if (amount.value !== null && amount.value !== undefined && amount.value !== "") {
    return {
      value: formatMoney(amount.value),
      sub: label,
      tone: direction === "Recovery" ? "success" : "neutral",
    };
  }
  return { value: "Not stated", sub: label, tone: "secondary" };
};

/** "Stage 2 of 6 · Submitted to insurer · since Oct 15" (or "· today"). */
export const matterStageLine = (matter: MatterRead, now = new Date()): string | null => {
  const total = matter.stages.length;
  const current = matter.stages[matter.current_index];
  if (!total || !current) return null;
  const parts = [`Stage ${matter.current_index + 1} of ${total}`, current.name];
  if (matter.since) {
    const since = parseSafetyDate(matter.since);
    if (since)
      parts.push(isSameDay(since, now) ? "today" : `since ${shortDateFormatter.format(since)}`);
  }
  return parts.join(" · ");
};

export type StageSegmentState = "done" | "current" | "todo" | "skipped";

/** The stage bar's segment state: the backend's skipped / not_applicable are drawn alike. */
export const stageSegmentState = (
  state: string,
  index: number,
  currentIndex: number,
): StageSegmentState => {
  if (state === "skipped" || state === "not_applicable") return "skipped";
  if (state === "done") return "done";
  if (state === "current" || index === currentIndex) return "current";
  return "todo";
};

/**
 * "Next: Oct 22 · Send Tom the video · Owner Rachel Kim" — "Next: Not set"
 * when the matter has no next step (Figma 6184:100828).
 */
export const matterFooterLine = (matter: MatterRead): string => {
  const parts: string[] = [];
  const nextDate = formatShortDate((matter.next?.date as string | null | undefined) ?? null);
  if (nextDate) parts.push(nextDate);
  if (matter.next?.text) parts.push(matter.next.text);
  const next = `Next: ${parts.length ? parts.join(" · ") : "Not set"}`;
  return matter.owner ? `${next} · Owner ${matter.owner}` : next;
};

/** The loss-of-use box's heading while the claim has none (Figma 6184:100874). */
export const LOSS_OF_USE_MISSING_TITLE = "Loss of use isn’t in the demand yet";

/**
 * The box's line under that heading: what the file's check adds after its own
 * opening sentence ("Trailer 5307 couldn't work from Oct 2 to Oct 9."), or
 * null when the hint is only the stock sentence.
 */
export const lossOfUseMissingLine = (hint: string): string | null => {
  const rest = hint.replace(
    /^\s*Loss of use isn[’']t in the (?:recovery )?demand(?: yet)?\.\s*/i,
    "",
  );
  return rest.trim() || null;
};

/** A hold item's window: "Sep 24 to Oct 3", "from Sep 24", "to Oct 3" or null (open-ended). */
export const holdItemRange = (item: Pick<HoldItemRead, "from" | "to">): string | null => {
  const from = formatShortDate(item.from);
  const to = formatShortDate(item.to);
  if (from && to) return `${from} to ${to}`;
  if (from) return `from ${from}`;
  if (to) return `to ${to}`;
  return null;
};

/** The 409 detail of a preventability review that already has a dispute. */
export interface ExistingDisputeConflict {
  message: string;
  disputeUuid: string;
  number: string | null;
}

/** Reads `{message, dispute_uuid, number}` from an axios 409; null for anything else. */
export const existingDisputeConflict = (error: unknown): ExistingDisputeConflict | null => {
  if (typeof error !== "object" || error === null) return null;
  const response = (error as { response?: { status?: number; data?: unknown } }).response;
  if (response?.status !== 409) return null;
  const detail = (response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail !== "object" || detail === null) return null;
  const { message, dispute_uuid: disputeUuid, number } = detail as Record<string, unknown>;
  if (typeof disputeUuid !== "string" || !disputeUuid) return null;
  return {
    message: typeof message === "string" ? message : "",
    disputeUuid,
    number: typeof number === "string" ? number : null,
  };
};
