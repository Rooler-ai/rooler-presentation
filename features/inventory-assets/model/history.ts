import type {
  AssetAssignmentRead,
  InventoryAssetRead,
  SignatureRef,
} from "@/shared/api/generated/models";

import type { InventoryStatusPresentation } from "./status";
import { capitalize } from "@/shared/lib/format";

/*
 * An asset's stints (`GET /inventory-assets/{uuid}/history`, newest first):
 * when it went out, on what, who was responsible, how the stint ended and the
 * e-sign state of the receipt and the return form. The asset page reads them
 * as the History table and the Current assignment card (Figma 6629:150919).
 */

/** The stint still open — `ended_on` null; the backend lists it first. */
export const currentStint = (history: readonly AssetAssignmentRead[]): AssetAssignmentRead | null =>
  history.find((row) => row.ended_on === null || row.ended_on === undefined) ?? null;

/** "truck 512" / "trailer T-88" / "a unit". */
export const stintUnitLabel = (row: AssetAssignmentRead): string => {
  if (row.truck) return `truck ${row.truck.truck_number ?? ""}`.trim();
  if (row.trailer) return `trailer ${row.trailer.trailer_number ?? ""}`.trim();
  return "a unit";
};

/** The unit's number alone — the second line under the driver's name. */
export const stintUnitNumber = (row: AssetAssignmentRead): string | null =>
  row.truck?.truck_number || row.trailer?.trailer_number || null;

/** "something_else" → "Something else". */
const humanize = (value: string): string => {
  const words = value.replace(/[_-]+/g, " ").trim();
  return words ? capitalize(words) : "";
};

/** The row's "What": how the stint reads in one line, from its outcome. */
export const stintWhat = (row: AssetAssignmentRead): string => {
  const unit = stintUnitLabel(row);
  switch (row.outcome ?? null) {
    case null:
      return `Out on ${unit}`;
    case "returned":
      return `Returned from ${unit}`;
    case "lost":
      return `Lost on ${unit}`;
    case "moved":
      return `Moved on from ${unit}`;
    default:
      return `${humanize(row.outcome ?? "")} — ${unit}`;
  }
};

/** The note under the "What": the end note once the stint is over, else the start note. */
export const stintNote = (row: AssetAssignmentRead): string | null =>
  (row.ended_on ? row.end_note || row.note : row.note)?.trim() || null;

/**
 * Who did what the row's "What" says (BAC-521, ask 5): whoever took it back or
 * moved it once the stint is over, whoever gave it out while it is open.
 */
export const stintBy = (row: AssetAssignmentRead): string | null =>
  (row.ended_on ? row.ended_by : row.started_by)?.name?.trim() || null;

/** The line under the "What": "by Rachel Kim · Scratched on the left". */
export const stintSubline = (row: AssetAssignmentRead): string | null => {
  const by = stintBy(row);
  return [by ? `by ${by}` : null, stintNote(row)].filter(Boolean).join(" · ") || null;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Midnight of the viewer's calendar day `value` falls on: a bare `yyyy-mm-dd`
 * is that day wherever the viewer is; an instant (`sent_at`) is the day it was
 * for them. Null when unreadable.
 */
const localDay = (value: string): number | null => {
  const dateOnly = DATE_ONLY.exec(value);
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
};

/** Whole days since `since` (a `yyyy-mm-dd` or an ISO instant), in the viewer's calendar; never negative. */
export const daysSince = (since: string, now: Date = new Date()): number => {
  const start = localDay(since);
  if (start === null) return 0;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.max(0, Math.round((today - start) / DAY_MS));
};

/** "today" / "1 day" / "3 days" — the Current assignment card's "Out for". */
export const outForLabel = (startedOn: string, now: Date = new Date()): string => {
  const days = daysSince(startedOn, now);
  if (days === 0) return "today";
  return days === 1 ? "1 day" : `${days} days`;
};

const NEUTRAL = "var(--label-tertiary)";

/**
 * An e-sign package's status as the pill reads it: Waiting while the driver
 * hasn't signed (sent / opened / pending…), Signed once completed, Declined,
 * Voided; a status this build doesn't know reads as it comes.
 */
export const signaturePresentation = (
  signature: SignatureRef | null | undefined,
): InventoryStatusPresentation | null => {
  if (!signature) return null;
  const status = signature.status.toLowerCase();
  if (status === "completed" || status === "signed") {
    return { label: "Signed", color: "var(--accent-green)" };
  }
  if (status === "declined" || status === "rejected") {
    return { label: "Declined", color: "var(--accent-red)" };
  }
  if (
    status === "voided" ||
    status === "cancelled" ||
    status === "canceled" ||
    status === "expired"
  ) {
    return { label: humanize(status), color: NEUTRAL };
  }
  return { label: "Waiting", color: "var(--accent-orange)" };
};

/**
 * What the page says about the stint that is still open: when it began and who
 * gave it out, the state it left in, its receipt. Read off the asset itself
 * (`current_assignment`, there with the first response) and, field by field,
 * off the history's open row when the asset's copy lacks one.
 */
export interface OpenStintFacts {
  startedOn: string;
  /** Who gave it out (`started_by.name`). */
  startedBy: string | null;
  /** The state it went out in (`condition_out`). */
  conditionOut: string | null;
  receipt: SignatureRef | null;
}

export const openStintFacts = (
  asset: Pick<InventoryAssetRead, "current_assignment">,
  stint: AssetAssignmentRead | null,
): OpenStintFacts | null => {
  const onAsset = asset.current_assignment ?? null;
  const startedOn = onAsset?.started_on ?? stint?.started_on;
  if (!startedOn) return null;
  return {
    startedOn,
    startedBy: (onAsset?.started_by?.name ?? stint?.started_by?.name)?.trim() || null,
    conditionOut: onAsset?.condition_out ?? stint?.condition_out ?? null,
    receipt: onAsset?.receipt_signature ?? stint?.receipt_signature ?? null,
  };
};

export interface ReceiptNotice {
  tone: "waiting" | "declined";
  text: string;
  /**
   * What sending again does (BAC-521, ask 8): a waiting receipt is the same
   * envelope e-mailed once more; a declined one is a new request.
   */
  action: "resend" | "send_again";
  /** How many times it was sent again, and when last (`reminder_count`, `reminded_at`). */
  reminders: { count: number; lastAt: string | null } | null;
}

/**
 * The notice over the asset page (6629:151549): the receipt of the open stint
 * still waits on the driver, or was declined. Nothing when there is no open
 * stint, no receipt was sent, or it is signed. The wait is counted from the
 * day the receipt went out (`sent_at`), else from the give-out.
 */
export const receiptNotice = (
  facts: OpenStintFacts | null,
  driverName: string | null | undefined,
  now: Date = new Date(),
): ReceiptNotice | null => {
  const receipt = facts?.receipt;
  if (!facts || !receipt) return null;
  const state = signaturePresentation(receipt);
  const who = driverName?.trim() || "the driver";
  const count = receipt.reminder_count ?? 0;
  const reminders = count > 0 ? { count, lastAt: receipt.reminded_at ?? null } : null;
  if (state?.label === "Declined") {
    return {
      tone: "declined",
      text: `${who} declined the receipt.`,
      action: "send_again",
      reminders,
    };
  }
  if (state?.label !== "Waiting") return null;
  const days = daysSince(receipt.sent_at || facts.startedOn, now);
  const since = days === 0 ? "since today" : `for ${days === 1 ? "1 day" : `${days} days`}`;
  return {
    tone: "waiting",
    text: `The receipt has been waiting on ${who} ${since}.`,
    action: "resend",
    reminders,
  };
};

/** "Sent again once" / "Sent again 3 times" — the notice's second line, before its date. */
export const remindersLabel = (count: number): string =>
  count === 1 ? "Sent again once" : `Sent again ${count} times`;
