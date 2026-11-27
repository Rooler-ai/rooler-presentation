import type { EventLogRead } from "@/shared/api/generated/models";
import type { ActivityFeedTone } from "@/shared/ui/activity-feed/types";
import { capitalize } from "@/shared/lib/format";

/*
 * A record's event log (`GET /core/event-logs`, any owner type) as Activity
 * cards — the truck's and the inspection's Activity tabs. The log carries no
 * category of its own, so each page names its categories and how to read
 * them off the action; the rest (title, changes, tone) is the same for all.
 */

/** One filter chip: what an entry is about, matched on its `action`. */
export interface OwnerActivityCategory<K extends string = string> {
  key: K;
  label: string;
  /** Matched against the lowercased action; null = the catch-all (put it last). */
  match: RegExp | null;
}

/** An event-log record, shaped for the shared Activity feed card. */
export interface OwnerActivityEntry<K extends string = string> {
  /** The record's uuid — the feed row's key. */
  uuid: string;
  category: K;
  /** The backend's sentence, else the action humanized ("Status changed"). */
  title: string;
  /** ISO datetime — the card's time pill. */
  occurred_at: string;
  /** One "Field: old → new" line per change the record lists; empty when none. */
  text: string;
  tone: ActivityFeedTone;
}

/** "status_changed" / "truck.updated" → "Status changed" / "Truck updated". */
export const humanizeAction = (action: string): string => {
  const words = action.replace(/[_.]+/g, " ").trim().toLowerCase();
  return words ? capitalize(words) : "Updated";
};

/** The first category whose `match` fits the action, else the catch-all (the last one). */
export const ownerActivityCategory = <K extends string>(
  action: string,
  categories: readonly OwnerActivityCategory<K>[],
): K => {
  const value = action.toLowerCase();
  const hit = categories.find((category) => category.match?.test(value));
  return (hit ?? categories[categories.length - 1]!).key;
};

/** Green for a creation or a reactivation, orange for a removal; everything else neutral. */
export const ownerActivityTone = (action: string): ActivityFeedTone => {
  const value = action.toLowerCase();
  if (/delet|remov|deactivat|archiv|out_of_service/.test(value)) return "attention";
  if (/creat|activat|restor/.test(value)) return "done";
  return "neutral";
};

const formatValue = (value: unknown): string => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean")
    return String(value);
  return JSON.stringify(value);
};

/** One field's before / after, in whichever shape the record wrote it. */
const readChange = (value: unknown): [unknown, unknown] | null => {
  if (Array.isArray(value) && value.length === 2) return [value[0], value[1]];
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const [from, to] of [
      ["old", "new"],
      ["from", "to"],
      ["before", "after"],
    ] as const) {
      if (from in record || to in record) return [record[from], record[to]];
    }
  }
  return null;
};

/**
 * The record's `changes` (free-form JSON) as "Field: old → new" lines. A
 * field whose shape is not a before / after pair is skipped rather than
 * dumped — the card stays readable when the backend writes something else.
 */
export const formatActivityChanges = (changes: EventLogRead["changes"]): string => {
  if (!changes || typeof changes !== "object") return "";
  return Object.entries(changes)
    .map(([field, value]) => {
      const change = readChange(value);
      if (!change) return null;
      return `${humanizeAction(field)}: ${formatValue(change[0])} → ${formatValue(change[1])}`;
    })
    .filter((line): line is string => line !== null)
    .join("\n");
};

/**
 * An event-log record as an Activity card: the backend's sentence as the
 * title, the changed fields as the body, a category and a tone read off the
 * action. Who did it is a bare `causer_id` on the record, so the card does
 * not name them.
 */
export const eventLogToActivityEntry = <K extends string>(
  log: EventLogRead,
  categories: readonly OwnerActivityCategory<K>[],
): OwnerActivityEntry<K> => ({
  uuid: log.uuid,
  category: ownerActivityCategory(log.action, categories),
  title: log.description?.trim() || humanizeAction(log.action),
  occurred_at: log.created_at,
  text: formatActivityChanges(log.changes),
  tone: ownerActivityTone(log.action),
});
