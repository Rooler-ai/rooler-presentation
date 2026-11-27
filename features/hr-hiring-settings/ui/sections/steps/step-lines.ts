import type { StepSetting } from "@/shared/api/generated/models";

import type { InsuranceLevel, InsuranceTrigger } from "../../../model/types";
import { capitalize } from "@/shared/lib/format";

/**
 * Pure text / ordering helpers of the Steps section (Figma 5764:91948): the grey
 * line under each step's label, the "N of M checks on" summary of a parent step,
 * and which positions a step may be dragged to.
 */

/** Grey lines for unlocked steps whose meaning isn't obvious from the label. */
const STEP_HINTS: Readonly<Record<string, string>> = {
  road_test: "Or accept the CDL instead, per driver",
  psp: "Optional under federal rules",
  pev: "Off by default",
};

const OPTIONAL_LINE = "Optional, can be turned off";
const ALWAYS_FIRST_LINE = "Always first";

const LEVEL_LABELS: Record<InsuranceLevel, string> = {
  required: "Required",
  optional: "Optional",
  off: "Off",
};

const TRIGGER_LABELS: Record<InsuranceTrigger, string> = {
  cdl_review: "sent after the CDL review",
  mvr_received: "sent after the MVR",
  screening_passed: "sent after screening",
};

/** `snake_case` key → "Snake case" — the label when the read model doesn't know a key. */
export const humanizeStepKey = (key: string): string => {
  const words = key.replace(/_/g, " ").trim();
  return words ? capitalize(words) : key;
};

/**
 * The backend's lock reason without its "…, can't be moved or turned off" tail —
 * the lock icon and the disabled switch already say that.
 */
export const shortLockedReason = (reason: string | null | undefined): string | null => {
  const text = reason?.trim();
  if (!text) return null;
  const cut = text.search(/,\s*can(?:'|’)t\b/i);
  return cut > 0 ? text.slice(0, cut).trim() : text;
};

/** Children that count as on — a locked child is always on. */
export const countChecksOn = (
  children: readonly { key: string; on: boolean }[],
  readChildren: readonly StepSetting[] = [],
): number =>
  children.filter((child) => child.on || readChildren.find((r) => r.key === child.key)?.locked)
    .length;

export const checksSummary = (on: number, total: number): string => `${on} of ${total} checks on`;

export const pluralContacts = (count: number): string =>
  count === 0 ? "no contacts" : count === 1 ? "1 contact" : `${count} contacts`;

/** "Required · sent after the MVR · 2 contacts" — the insurance step's line (form values, live). */
export const insuranceLine = (
  level: InsuranceLevel,
  trigger: InsuranceTrigger,
  hireContacts: number,
): string => {
  if (level === "off") return "Off";
  return [LEVEL_LABELS[level], TRIGGER_LABELS[trigger], pluralContacts(hireContacts)]
    .filter(Boolean)
    .join(" · ");
};

/**
 * The grey line under a top-level step: always-first → "Always first"; a parent
 * → the live "N of M checks on"; a locked step → its (short) lock reason; else
 * a key hint or "Optional, can be turned off". The insurance step's line is
 * `insuranceLine` (it reads other form fields).
 */
export const stepSecondaryLine = (
  read: StepSetting | undefined,
  children: readonly { key: string; on: boolean }[],
  key: string,
): string => {
  if (read?.always_first) return ALWAYS_FIRST_LINE;
  if (children.length > 0) {
    return checksSummary(countChecksOn(children, read?.children ?? []), children.length);
  }
  if (read?.locked) return shortLockedReason(read.locked_reason) ?? "Required";
  return STEP_HINTS[key] ?? OPTIONAL_LINE;
};

/** The grey line under a child check; `null` = label alone (as "Background check" in the design). */
export const childSecondaryLine = (read: StepSetting | undefined, key: string): string | null => {
  if (read?.locked) return shortLockedReason(read.locked_reason) ?? "Required";
  return STEP_HINTS[key] ?? null;
};

/**
 * How many leading positions an always-first step must stay within — the backend's
 * steps validator (`app/hr/hiring/services/settings.py` `_validate_steps`) refuses
 * an always-first step outside the first two by order.
 */
export const ALWAYS_FIRST_SLOTS = 2;

/** `items` with the one at `from` moved to `to` (dnd-kit's `arrayMove`, pure). */
const moved = <T>(items: readonly T[], from: number, to: number): T[] => {
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item as T);
  return next;
};

/**
 * Whether the step at `from` may move to `to` (indexes in the steps array) —
 * what the backend accepts on save: the order is free except that every
 * always-first step (consents, application) must end up in the first
 * `ALWAYS_FIRST_SLOTS` positions. Federal-locked steps (screening, drug test) can't
 * be turned off but CAN move; the two always-first steps may swap.
 *
 * With `stages` (each step's board stage, same indexes), a step also stays in
 * its own stage: the page draws the steps under their stage headers, and a step
 * dropped into another stage's block would interleave them (the backend doesn't
 * check the stage).
 */
export const canMoveStep = (
  alwaysFirst: readonly boolean[],
  from: number,
  to: number,
  stages?: readonly (string | undefined)[],
): boolean => {
  const last = alwaysFirst.length - 1;
  if (from === to || from < 0 || to < 0 || from > last || to > last) return false;
  if (stages && stages[from] !== stages[to]) return false;
  return moved(alwaysFirst, from, to).every((first, index) => !first || index < ALWAYS_FIRST_SLOTS);
};

/** Whether the step at `index` has anywhere to go (its grip is enabled). */
export const isStepMovable = (
  alwaysFirst: readonly boolean[],
  index: number,
  stages?: readonly (string | undefined)[],
): boolean => alwaysFirst.some((_, to) => canMoveStep(alwaysFirst, index, to, stages));

export type StepStageGroup<S extends string> = {
  stage: S;
  /** Indexes in the steps array, in array order. */
  indexes: number[];
};

/**
 * The steps under their stage headers: one group per stage of `stageOrder`
 * (empty ones too — Lead has no steps but carries its time limit), each with the
 * array indexes of its steps in array order. A step with an unknown or missing
 * stage stays with the step before it (the first stage if it leads), so nothing
 * drops off the page.
 */
export const groupStepsByStage = <S extends string>(
  stepStages: readonly (string | undefined)[],
  stageOrder: readonly S[],
): StepStageGroup<S>[] => {
  const groups = stageOrder.map((stage) => ({ stage, indexes: [] as number[] }));
  const byStage = new Map(groups.map((group) => [group.stage as string, group]));
  let previous = groups[0];
  stepStages.forEach((stage, index) => {
    const group = (stage !== undefined && byStage.get(stage)) || previous;
    group?.indexes.push(index);
    previous = group;
  });
  return groups;
};
