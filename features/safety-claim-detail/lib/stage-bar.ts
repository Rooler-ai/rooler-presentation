import type { ClaimStageRead, OpenRequiredTaskRead } from "@/shared/api/generated/models";

import { formatShortDate, isSameDay, parseClaimDate } from "./dates";

/** A stage's drawn state; `todo` is "not started". */
export type StageVisualState = "done" | "current" | "skipped" | "todo" | "not_applicable";

export const CLOSED_STAGE_KEY = "__closed__";

export interface StageBarItem {
  /** Stage uuid, or {@link CLOSED_STAGE_KEY} for the client-drawn "Closed". */
  key: string;
  stage: ClaimStageRead | null;
  number: number | null;
  name: string;
  state: StageVisualState;
  /** 12px line under the name; "" for none. */
  sub: string;
  isClosed: boolean;
}

const STATES: readonly StageVisualState[] = [
  "done",
  "current",
  "skipped",
  "todo",
  "not_applicable",
];

export const toStageState = (stage: Pick<ClaimStageRead, "state" | "not_applicable">) => {
  if (stage.not_applicable) return "not_applicable" as const;
  return (STATES as readonly string[]).includes(stage.state)
    ? (stage.state as StageVisualState)
    : ("todo" as const);
};

/**
 * The stage bar (design-claim-detail §2.3): the backend's stages in order, then
 * "Closed", which is never a row. Subs: done → its day, skipped → "Skipped",
 * current → "Since {day}", the first not-started stage after the current one →
 * "Next", Closed → its day ("Today") once closed.
 */
export const buildStageBar = (
  stages: readonly ClaimStageRead[],
  closedAt: string | null | undefined,
  now: Date = new Date(),
): StageBarItem[] => {
  const ordered = [...stages].sort((a, b) => a.position - b.position);
  const currentIndex = ordered.findIndex((s) => toStageState(s) === "current");
  const nextIndex =
    currentIndex >= 0
      ? ordered.findIndex((s, i) => i > currentIndex && toStageState(s) === "todo")
      : -1;

  const items: StageBarItem[] = ordered.map((stage, index) => {
    const state = toStageState(stage);
    let sub = "";
    if (state === "done") sub = formatShortDate(stage.done_at);
    else if (state === "skipped") sub = "Skipped";
    else if (state === "current")
      sub = stage.entered_at ? `Since ${formatShortDate(stage.entered_at)}` : "";
    else if (state === "not_applicable") sub = "Not applicable";
    else if (index === nextIndex) sub = "Next";
    return {
      key: stage.uuid,
      stage,
      number: stage.number ?? null,
      name: stage.name,
      state,
      sub,
      isClosed: false,
    };
  });

  const closedDate = parseClaimDate(closedAt);
  let closedSub = "";
  if (closedDate) closedSub = isSameDay(closedDate, now) ? "Today" : formatShortDate(closedAt);
  else if (currentIndex >= 0 && nextIndex < 0) closedSub = "Next";

  const lastNumber = items.reduce((max, item) => Math.max(max, item.number ?? 0), 0);
  items.push({
    key: CLOSED_STAGE_KEY,
    stage: null,
    number: lastNumber + 1,
    name: "Closed",
    state: closedDate ? "done" : "todo",
    sub: closedSub,
    isClosed: true,
  });
  return items;
};

const STATE_WORDS: Record<StageVisualState, string> = {
  done: "done",
  skipped: "skipped",
  current: "current stage",
  todo: "not started",
  not_applicable: "not applicable",
};

/** `Stage {n}, {label}, {state}` + `, showing` when it's the viewed one. */
export const stageAriaLabel = (item: StageBarItem, showing: boolean): string => {
  const head = item.number !== null ? `Stage ${item.number}, ${item.name}` : item.name;
  return `${head}, ${STATE_WORDS[item.state]}${showing ? ", showing" : ""}`;
};

/** The stage panel's meta line for a viewed stage that isn't the current one. */
export const stagePanelMeta = (item: StageBarItem): string => {
  if (item.state === "done") return item.sub ? `Done ${item.sub}` : "Done";
  if (item.state === "skipped") return "Skipped";
  if (item.state === "not_applicable") return "Not applicable";
  return "Not started";
};

/**
 * The stepper segment's hover text: the screen-reader name, and for a skipped
 * stage who skipped it, when and why ("Skipped on Oct 9 by Rachel Kim. Below the deductible.").
 */
export const stageSegmentTitle = (item: StageBarItem): string => {
  const head = stageAriaLabel(item, false);
  return item.state === "skipped" && item.stage ? `${head}. ${skippedNote(item.stage)}` : head;
};

/** `Skipped on {day} by {who}. {reason}` */
export const skippedNote = (stage: ClaimStageRead): string => {
  const parts = ["Skipped"];
  if (stage.skipped_at) parts.push(`on ${formatShortDate(stage.skipped_at)}`);
  if (stage.skipped_by?.full_name) parts.push(`by ${stage.skipped_by.full_name}`);
  const head = `${parts.join(" ")}.`;
  return stage.skipped_reason ? `${head} ${stage.skipped_reason}` : head;
};

/**
 * Stages strictly between the current one and `target` that would become
 * skipped by moving forward to it — the move needs a reason when any would.
 */
export const stagesSkippedByMove = (
  stages: readonly ClaimStageRead[],
  targetUuid: string,
): ClaimStageRead[] => {
  const ordered = [...stages].sort((a, b) => a.position - b.position);
  const current = ordered.findIndex((s) => toStageState(s) === "current");
  const target = ordered.findIndex((s) => s.uuid === targetUuid);
  if (current < 0 || target <= current) return [];
  return ordered.slice(current + 1, target).filter((s) => toStageState(s) === "todo");
};

export const SKIP_REASON_MIN = 10;

/** Where one of the stepper's ‹ / › buttons takes the claim; null = nowhere (disabled). */
export type StageMove =
  { kind: "move"; stage: ClaimStageRead } | { kind: "close" } | { kind: "reopen" } | null;

/**
 * The stepper's ‹ / ›: the nearest stage before / after the current one,
 * passing over not-applicable ones. Past the last stage › closes the claim;
 * on a closed claim ‹ reopens it (back to its last stage).
 */
export const stageMoves = (
  stages: readonly ClaimStageRead[],
  closed: boolean,
): { back: StageMove; forward: StageMove } => {
  if (closed) return { back: { kind: "reopen" }, forward: null };
  const usable = [...stages]
    .sort((a, b) => a.position - b.position)
    .filter((s) => toStageState(s) !== "not_applicable");
  const current = usable.findIndex((s) => toStageState(s) === "current");
  if (current < 0) return { back: null, forward: usable.length === 0 ? { kind: "close" } : null };
  const before = usable[current - 1];
  const after = usable[current + 1];
  return {
    back: before ? { kind: "move", stage: before } : null,
    forward: after ? { kind: "move", stage: after } : { kind: "close" },
  };
};

/**
 * "Move the claim here" on a viewed stage: only a stage not started yet and
 * after the current one — never back onto a done, skipped or not-applicable
 * stage, and never on a closed claim.
 */
export const canMoveClaimHere = (
  item: StageBarItem,
  current: StageBarItem | null,
  closed: boolean,
): boolean => {
  if (closed || item.isClosed || !item.stage || item.state !== "todo") return false;
  if (!current?.stage) return true;
  return item.stage.position > current.stage.position;
};

/** Open required tasks by stage, in the order they arrive; stage-less ones last. */
export interface OpenTasksGroup {
  key: string;
  /** The stage's name; null for tasks with no stage (the cargo clock's, decision letters). */
  stageName: string | null;
  titles: string[];
}

export const groupOpenTasks = (tasks: readonly OpenRequiredTaskRead[]): OpenTasksGroup[] => {
  const groups = new Map<string, OpenTasksGroup>();
  for (const task of tasks) {
    const key = task.stage_uuid ?? "";
    const group = groups.get(key) ?? {
      key: key || "no-stage",
      stageName: task.stage_uuid ? (task.stage_name ?? null) : null,
      titles: [],
    };
    group.titles.push(task.title);
    groups.set(key, group);
  }
  const list = [...groups.values()];
  return [...list.filter((g) => g.key !== "no-stage"), ...list.filter((g) => g.key === "no-stage")];
};

/** `New: 3 tasks not done` / `Other tasks: 1 task not done`. */
export const openTasksHeading = (group: OpenTasksGroup): string => {
  const n = group.titles.length;
  return `${group.stageName ?? "Other tasks"}: ${n} ${n === 1 ? "task" : "tasks"} not done`;
};

// ── Edit stages (PUT …/stages: the whole list, in order) ────────────────────

export type StageDraftChip =
  "Done" | "Current" | "Skipped" | "Not started" | "Not applicable" | "New";

export interface StageDraft {
  /** The stage uuid, or a client key for a row added in the dialog. */
  key: string;
  /** Null for a row added in the dialog (saved as a new stage). */
  uuid: string | null;
  name: string;
  notApplicable: boolean;
  /** The saved state: done / current / skipped can't be marked not applicable. */
  state: StageVisualState | "new";
  /** Added on this claim (not from the template): the only saved stages that can be removed. */
  addedOnClaim: boolean;
}

/** `added_on_claim` (handoff 36): false = a template stage, never removed. */
const addedOnClaim = (stage: ClaimStageRead): boolean => stage.added_on_claim === true;

export const toStageDrafts = (stages: readonly ClaimStageRead[]): StageDraft[] =>
  [...stages]
    .sort((a, b) => a.position - b.position)
    .map((stage) => ({
      key: stage.uuid,
      uuid: stage.uuid,
      name: stage.name,
      notApplicable: toStageState(stage) === "not_applicable",
      state: toStageState(stage),
      addedOnClaim: addedOnClaim(stage),
    }));

export const newStageDraft = (key: string): StageDraft => ({
  key,
  uuid: null,
  name: "",
  notApplicable: false,
  state: "new",
  addedOnClaim: true,
});

/** The chip beside a stage's name field, from the draft (so "It applies" reads Not started at once). */
export const stageDraftChip = (draft: StageDraft): StageDraftChip => {
  if (draft.state === "new") return "New";
  if (draft.notApplicable) return "Not applicable";
  if (draft.state === "done") return "Done";
  if (draft.state === "current") return "Current";
  if (draft.state === "skipped") return "Skipped";
  return "Not started";
};

/** "Not applicable" / "It applies" only on a stage that hasn't started (or a new one). */
export const canToggleApplies = (draft: StageDraft): boolean =>
  draft.state === "todo" || draft.state === "not_applicable" || draft.state === "new";

/** Remove only a stage added on this claim and not started yet, or a row added in the dialog. */
export const canRemoveStage = (draft: StageDraft): boolean =>
  draft.uuid === null || (draft.addedOnClaim && canToggleApplies(draft));

/** The dialog's own check before PUT; the backend answers the same words. */
export const stageDraftsError = (drafts: readonly StageDraft[]): string | null => {
  if (drafts.some((d) => d.uuid === null && !d.name.trim())) return "Name the new stage first.";
  if (drafts.some((d) => !d.name.trim())) return "Give every stage a name.";
  return null;
};
