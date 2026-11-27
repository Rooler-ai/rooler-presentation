import type { SafetyTone } from "../model/tone";
import { formatShortDate, parseSafetyDate, todayIso } from "./dates";

/*
 * The deadlines of a Safety record page's Main tab (the claim's and the
 * inspection's Deadlines panels): one rule for when a date is late or close,
 * and for the panel's chip. Pure, so the features' unit-tested libs use it.
 */

export type SafetyDeadlineState = "late" | "soon" | "ok";

/** A deadline this many days off (or fewer) is due soon. */
export const SAFETY_DUE_SOON_DAYS = 7;

/** Late before today, due soon within `SAFETY_DUE_SOON_DAYS`, else on time. `day` is YYYY-MM-DD. */
export const safetyDeadlineState = (day: string, now: Date = new Date()): SafetyDeadlineState => {
  const today = todayIso(now);
  const soon = todayIso(new Date(now.getTime() + SAFETY_DUE_SOON_DAYS * 86_400_000));
  return day < today ? "late" : day <= soon ? "soon" : "ok";
};

/**
 * The panel's chip from its rows' states (and any extra, e.g. the cargo
 * clock's own): Late if one is late, Due soon if one is close, else On
 * time; null with nothing to judge.
 */
export const safetyDeadlinesChip = (
  states: readonly SafetyDeadlineState[],
): { label: string; tone: SafetyTone } | null => {
  if (states.includes("late")) return { label: "Late", tone: "danger" };
  if (states.includes("soon")) return { label: "Due soon", tone: "warning" };
  return states.length > 0 ? { label: "On time", tone: "success" } : null;
};

/** A row's right-hand pill: "Late since Oct 27", "Due today", "Due in 3 days", "Due Nov 4". */
export const safetyDeadlinePill = (
  day: string,
  now: Date = new Date(),
): { label: string; tone: SafetyTone } => {
  const state = safetyDeadlineState(day, now);
  if (state === "late") return { label: `Late since ${formatShortDate(day)}`, tone: "danger" };
  const date = parseSafetyDate(day);
  const today = parseSafetyDate(todayIso(now));
  const days = date && today ? Math.round((date.getTime() - today.getTime()) / 86_400_000) : null;
  if (days === 0) return { label: "Due today", tone: "warning" };
  if (state === "soon" && days !== null)
    return { label: `Due in ${days} ${days === 1 ? "day" : "days"}`, tone: "warning" };
  return { label: `Due ${formatShortDate(day)}`, tone: "muted" };
};
