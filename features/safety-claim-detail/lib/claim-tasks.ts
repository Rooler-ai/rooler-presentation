import type { ClaimTaskRead, ClaimTaskUpdate } from "@/shared/api/generated/models";

import { todayIso } from "./dates";

/** The Tasks board's columns (Figma 5843:89014). */
export type ClaimTaskColumn = "todo" | "in_progress" | "done";

export const CLAIM_TASK_COLUMNS: { id: ClaimTaskColumn; label: string }[] = [
  { id: "todo", label: "To Do" },
  { id: "in_progress", label: "In Progress" },
  { id: "done", label: "Done" },
];

/**
 * A task's column: Done once checked off, In Progress once started
 * (`started_at`, BAC-469), else To Do. `done_at` wins — a done task keeps its
 * `started_at` as history.
 */
export const claimTaskColumn = (
  task: Pick<ClaimTaskRead, "done_at" | "started_at">,
): ClaimTaskColumn => (task.done_at ? "done" : task.started_at ? "in_progress" : "todo");

/**
 * The PATCH that puts a task in `column` — both flags in one request, so a
 * move never leaves a stale one: To Do clears both, In Progress starts it,
 * Done checks it off (and keeps `started_at`).
 */
export const claimTaskColumnPatch = (column: ClaimTaskColumn): ClaimTaskUpdate =>
  column === "done" ? { done: true } : { done: false, started: column === "in_progress" };

/**
 * The tasks of the viewed stage, in their order: its own, plus the tasks
 * outside every stage while the viewed stage is the current one. Driver
 * charges only for those who may charge a driver.
 */
export const stageTasks = (
  tasks: readonly ClaimTaskRead[],
  stageKey: string,
  { isCurrent, canCharge }: { isCurrent: boolean; canCharge: boolean },
): ClaimTaskRead[] =>
  tasks
    .filter((t) => t.stage_uuid === stageKey || (isCurrent && !t.stage_uuid))
    .filter((t) => t.kind !== "driver_charge" || canCharge)
    .sort((a, b) => a.display_order - b.display_order);

/** The order a new task takes: after every task the claim has. */
export const nextTaskOrder = (tasks: readonly ClaimTaskRead[]): number =>
  tasks.reduce((max, t) => Math.max(max, t.display_order + 1), 0);

/** Not done and due before today. */
export const isTaskOverdue = (
  task: Pick<ClaimTaskRead, "due_date" | "done_at">,
  today: string = todayIso(),
): boolean => Boolean(task.due_date && !task.done_at && task.due_date < today);

/**
 * A PATCH applied to a cached task ahead of the server, so a dropped card
 * stays where it landed. `assigneeName` is the picked person's name (the body
 * holds only the uuid). The PATCH's answer replaces it.
 */
export const applyTaskPatch = (
  task: ClaimTaskRead,
  body: ClaimTaskUpdate,
  assigneeName?: string | null,
): ClaimTaskRead => {
  const next = { ...task };
  if (body.done === true) next.done_at = task.done_at ?? new Date().toISOString();
  if (body.done === false) next.done_at = null;
  if (body.started === true) next.started_at = task.started_at ?? new Date().toISOString();
  if (body.started === false) next.started_at = null;
  if (body.title) next.title = body.title;
  if (body.note !== undefined) next.note = body.note;
  if (body.due_date !== undefined) next.due_date = body.due_date;
  if (body.assignee_uuid !== undefined)
    next.assignee = body.assignee_uuid
      ? { uuid: body.assignee_uuid, full_name: assigneeName ?? task.assignee?.full_name ?? "" }
      : null;
  return next;
};

/**
 * A task's key the backend's way (`stages.slug`): "Workers’ comp claim" →
 * "workers_comp_claim". Apostrophes drop, everything else that isn't a
 * letter or digit becomes one "_", 60 characters at most.
 */
export const taskSlug = (text: string | null | undefined): string =>
  (text ?? "")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);

/** Which Recovery demand action a Recovery stage task opens (handoff 28). */
export type RecoveryTaskAction = "send" | "answer" | "loss_of_use";

/**
 * What pressing a task does beyond the plain checkbox (FRONTEND-320 #7, #15,
 * #16, #19, #20, handoff 28 / 31):
 * - `complete`: the task's `form` block, sent to `POST …/tasks/{uuid}/complete`;
 * - `insurer_report`: the "Report it to … insurer" form (`POST …/insurer-report`);
 * - `osha_log`, `work_status`, `injury`: the driver injury forms;
 * - `recovery`: opens an action of the Recovery demand card.
 * `null` → the plain task.
 */
export type ClaimTaskAction =
  | { type: "complete"; form: NonNullable<ClaimTaskRead["form"]> }
  | { type: "insurer_report" }
  | { type: "osha_log" }
  | { type: "work_status" }
  | { type: "days_away" }
  | { type: "injury" }
  | { type: "recovery"; action: RecoveryTaskAction };

/** Template keys of earlier default templates → today's (the backend's `task_facts.ALIASES`). */
const TASK_KEY_ALIASES: Record<string, string> = {
  record_what_happened_and_where_the_driver_was_treated:
    "record_what_happened_and_where_he_was_treated",
  add_loss_of_use_to_the_demand: "claim_loss_of_use",
  file_the_workers_comp_or_occupational_accident_claim: "report_it_to_the_workers_comp_insurer",
};

const KEY_ACTIONS: Record<string, ClaimTaskAction> = {
  report_it_to_the_cargo_insurer: { type: "insurer_report" },
  report_it_to_our_insurer: { type: "insurer_report" },
  report_it_to_the_workers_comp_insurer: { type: "insurer_report" },
  enter_it_on_the_osha_300_log: { type: "osha_log" },
  record_the_doctors_work_status: { type: "work_status" },
  // Earlier templates' Treatment and time off task; the days live on the injury (PUT …/injury).
  track_days_away_and_restricted_work: { type: "days_away" },
  // The backend reads the form from this key too (handoff 36), for tasks whose form column is empty.
  record_the_insurers_offer_and_the_deductible: { type: "complete", form: "insurer_offer" },
  record_what_happened_and_where_he_was_treated: { type: "injury" },
  send_the_demand: { type: "recovery", action: "send" },
  claim_loss_of_use: { type: "recovery", action: "loss_of_use" },
  record_their_answer: { type: "recovery", action: "answer" },
};

/** A task's key: its template key, else the slug of its title (as the backend reads it). */
export const taskKey = (task: Pick<ClaimTaskRead, "template_key" | "title">): string => {
  const key = task.template_key || taskSlug(task.title);
  return TASK_KEY_ALIASES[key] ?? key;
};

export const claimTaskAction = (
  task: Pick<ClaimTaskRead, "template_key" | "title" | "form">,
): ClaimTaskAction | null => {
  if (task.form) return { type: "complete", form: task.form };
  return KEY_ACTIONS[taskKey(task)] ?? null;
};

/** The line "Claim loss of use" reads in place of a form (FRONTEND-320 #16). */
export const LOSS_OF_USE_HINT = "Opens in Recovery demand, on the right.";

/**
 * The tasks list (`GET …/tasks`) with what only the claim detail's `tasks`
 * carry: the real `line` (the list returns the title there), and `form` /
 * `template_key` when the list lacks them (handoff 28). The list's own
 * state (done, started, assignee) wins — it holds the board's optimistic moves.
 */
export const withDetailTaskFields = (
  tasks: readonly ClaimTaskRead[],
  detailTasks: readonly ClaimTaskRead[] | null | undefined,
): ClaimTaskRead[] => {
  if (!detailTasks || detailTasks.length === 0) return [...tasks];
  const byUuid = new Map(detailTasks.map((t) => [t.uuid, t]));
  return tasks.map((task) => {
    const detail = byUuid.get(task.uuid);
    if (!detail) return task;
    return {
      ...task,
      line: detail.line ?? task.line,
      form: task.form ?? detail.form,
      template_key: task.template_key ?? detail.template_key,
    };
  });
};

/** The line shown under a task's title; null when it only repeats the title. */
export const taskSubline = (task: Pick<ClaimTaskRead, "line" | "title">): string | null => {
  const line = task.line?.trim();
  return line && line !== task.title.trim() ? line : null;
};

/**
 * The days a unit couldn't work: `to` is the day it worked again, so
 * Oct 2 → Oct 9 is 7 days. Null until both dates are in and `to` is after `from`.
 */
export const downtimeDays = (from: string, to: string): number | null => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return null;
  const days = Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000,
  );
  return Number.isFinite(days) && days > 0 ? days : null;
};
