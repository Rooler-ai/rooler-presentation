/**
 * Training assignments (safety handoff 15, Part 3 S7): coaching and lessons in one queue.
 * Pure helpers and the form schemas of the lesson actions — assign, record the result,
 * excuse, schedule. Statuses, labels and "overdue" come from the API; nothing here derives them.
 */
import { format, isValid, parseISO } from "date-fns";
import { z } from "zod";

import type {
  AssignmentAction,
  TrainingAssignmentCreate,
  TrainingAssignmentRead,
  TrainingAssignmentUpdate,
  TrainingExcuseCreate,
  TrainingResultCreate,
} from "@/shared/api/generated/models";
// Deep import: the tenancy barrel pulls React hooks into vitest graphs.
import { companyUuidSchema } from "@/shared/tenancy/company-uuid-schema";

/** How a lesson is given (`TrainingAssignmentCreate.delivery`), in the backend's words. */
export const LESSON_DELIVERY_OPTIONS = [
  { value: "driver_app", label: "In the driver app" },
  { value: "call", label: "Coach call" },
  { value: "in_person", label: "In person" },
] as const;
export type LessonDelivery = (typeof LESSON_DELIVERY_OPTIONS)[number]["value"];
const LESSON_DELIVERY_VALUES = LESSON_DELIVERY_OPTIONS.map((o) => o.value) as [
  LessonDelivery,
  ...LessonDelivery[],
];

/** What a coach records a result for: a call, a session, or an outside quiz's score. */
export const RESULT_DELIVERY_OPTIONS = [
  { value: "call", label: "Coach call" },
  { value: "in_person", label: "In person" },
  { value: "driver_app", label: "Outside quiz score" },
] as const;

/** Why a lesson is closed without it (`TrainingExcuseCreate.reason`). */
export const EXCUSE_REASON_OPTIONS = [
  { value: "not_needed", label: "Not needed" },
  { value: "duplicate", label: "Duplicate" },
  { value: "driver_separated", label: "Driver left the company" },
  { value: "other", label: "Other" },
] as const;
export type ExcuseReason = (typeof EXCUSE_REASON_OPTIONS)[number]["value"];
const EXCUSE_REASON_VALUES = EXCUSE_REASON_OPTIONS.map((o) => o.value) as [
  ExcuseReason,
  ...ExcuseReason[],
];

/** Open statuses (handoff 15): `assigned`, `scheduled`, `in_progress`. */
const OPEN_STATUSES = new Set(["assigned", "scheduled", "in_progress"]);

export const isTrainingOpen = (assignment: Pick<TrainingAssignmentRead, "status">): boolean =>
  OPEN_STATUSES.has(assignment.status);

/**
 * A coaching (closes on its events) rather than a lesson. Older reads have no
 * `is_coaching`: coaching is the `safety_event` trigger.
 */
export const isCoachingAssignment = (
  assignment: Pick<TrainingAssignmentRead, "is_coaching" | "trigger">,
): boolean => assignment.is_coaching ?? assignment.trigger === "safety_event";

/** The `actions[]` keys the assignment dialog has a control for. */
export type TrainingActionKey = "record_result" | "schedule" | "excuse" | "coach" | "edit";

/**
 * One button of the read's `actions[]`, or `null` when the API doesn't offer
 * it. The API decides by status, delivery and the caller's permissions, and
 * names the button.
 */
export const trainingAction = (
  assignment: Pick<TrainingAssignmentRead, "actions">,
  key: TrainingActionKey,
): AssignmentAction | null => assignment.actions?.find((a) => a.action === key) ?? null;

/** "85 of 100 · pass 80" / "Pass mark 80" / null. */
export function scoreLine(
  assignment: Pick<TrainingAssignmentRead, "score" | "pass_mark">,
): string | null {
  const { score, pass_mark: passMark } = assignment;
  if (score !== null && score !== undefined) {
    return passMark !== null && passMark !== undefined
      ? `${score} · pass ${passMark}`
      : String(score);
  }
  return passMark !== null && passMark !== undefined ? `Pass mark ${passMark}` : null;
}

/** `POST …/result` answered — a plain sentence for the toast. */
export function trainingResultMessage(result: string): string {
  switch (result) {
    case "passed":
      return "Passed. The lesson is closed.";
    case "retry":
      return "Not passed. The driver gets one more try in the app.";
    case "repeat_session":
      return "Not passed. The lesson stays open for another session.";
    case "call":
      return "Not passed again. It's now a coach call.";
    case "waiting_for_score":
      return "Waiting for the score.";
    default:
      return "Result saved.";
  }
}

/** `YYYY-MM-DDTHH:MM` (the date-time field, local) from an ISO instant; "" when unset. */
export function toLocalDateTimeInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = parseISO(iso);
  return isValid(date) ? format(date, "yyyy-MM-dd'T'HH:mm") : "";
}

/** The date-time field's local `YYYY-MM-DDTHH:MM` → an ISO instant; null when empty or unreadable. */
export function fromLocalDateTimeInput(value: string): string | null {
  if (!value) return null;
  const date = parseISO(value);
  return isValid(date) ? date.toISOString() : null;
}

// ── forms ───────────────────────────────────────────────────────────────────

const NOTE_MAX = 2000;
const RESULT_NOTE_MAX = 4000;

/** Assign a lesson by hand (`POST /safety/training-assignments`). */
export const assignLessonFormSchema = z.object({
  company_uuid: companyUuidSchema(true),
  driver_uuid: z.string().min(1, "Choose a driver"),
  lesson_uuid: z.string().min(1, "Choose a lesson"),
  delivery: z.enum(LESSON_DELIVERY_VALUES),
  owner_uuid: z.string(),
  due_on: z.string(),
  note: z.string().trim().max(NOTE_MAX, `Keep the note to ${NOTE_MAX} characters.`),
});
export type AssignLessonFormValues = z.infer<typeof assignLessonFormSchema>;

export const assignLessonDefaults = (companyUuid = ""): AssignLessonFormValues => ({
  company_uuid: companyUuid,
  driver_uuid: "",
  lesson_uuid: "",
  delivery: "driver_app",
  owner_uuid: "",
  due_on: "",
  note: "",
});

/** The body — the coach and the due date only when picked (the backend defaults both). */
export function assignLessonBody(values: AssignLessonFormValues): TrainingAssignmentCreate {
  const note = values.note.trim();
  return {
    driver_uuid: values.driver_uuid,
    lesson_uuid: values.lesson_uuid,
    delivery: values.delivery,
    ...(values.owner_uuid ? { owner_uuid: values.owner_uuid } : {}),
    ...(values.due_on ? { due_on: values.due_on } : {}),
    ...(note ? { note } : {}),
  };
}

/** Did it go well — for a session recorded without a score. */
export const RESULT_OUTCOME_OPTIONS = [
  { value: "passed", label: "Done, passed" },
  { value: "failed", label: "Needs another session" },
] as const;

/** Record the result (`POST …/result`). A score is 0–100; without one, the outcome decides. */
export const trainingResultFormSchema = z
  .object({
    delivery: z.enum(["call", "in_person", "driver_app"]),
    score: z
      .string()
      .trim()
      .refine(
        (raw) => raw === "" || (/^\d{1,3}$/.test(raw) && Number(raw) <= 100),
        "Enter a score from 0 to 100.",
      ),
    outcome: z.enum(["passed", "failed"]),
    note: z.string().trim().max(RESULT_NOTE_MAX, `Keep the note to ${RESULT_NOTE_MAX} characters.`),
  })
  .superRefine((values, ctx) => {
    // An outside quiz is a score; the coach has nothing else to record for it.
    if (values.delivery === "driver_app" && values.score === "") {
      ctx.addIssue({ code: "custom", path: ["score"], message: "Enter the quiz score." });
    }
  });
export type TrainingResultFormValues = z.infer<typeof trainingResultFormSchema>;

/** The form's start: the outside quiz waits for its score; a session defaults to how it was booked. */
export function trainingResultDefaults(
  assignment: Pick<TrainingAssignmentRead, "status" | "delivery">,
): TrainingResultFormValues {
  const delivery =
    assignment.status === "in_progress"
      ? "driver_app"
      : assignment.delivery === "in_person"
        ? "in_person"
        : "call";
  return { delivery, score: "", outcome: "passed", note: "" };
}

export function trainingResultBody(values: TrainingResultFormValues): TrainingResultCreate {
  const note = values.note.trim();
  const score = values.score.trim();
  return {
    delivery: values.delivery,
    ...(score !== "" ? { score: Number(score) } : { passed: values.outcome === "passed" }),
    ...(note ? { note } : {}),
  };
}

/** Excuse (`POST …/excuse`): the note is required for "Other" — the backend's own sentence. */
export const trainingExcuseFormSchema = z
  .object({
    reason: z.enum(EXCUSE_REASON_VALUES),
    note: z.string().trim().max(NOTE_MAX, `Keep the note to ${NOTE_MAX} characters.`),
  })
  .superRefine((values, ctx) => {
    if (values.reason === "other" && values.note === "") {
      ctx.addIssue({ code: "custom", path: ["note"], message: "Say why in a few words." });
    }
  });
export type TrainingExcuseFormValues = z.infer<typeof trainingExcuseFormSchema>;

export function trainingExcuseBody(values: TrainingExcuseFormValues): TrainingExcuseCreate {
  const note = values.note.trim();
  return { reason: values.reason, ...(note ? { note } : {}) };
}

/** Schedule (`PATCH` `scheduled_at` + `delivery`): an empty time clears the booking. */
export const trainingScheduleFormSchema = z.object({
  scheduledAt: z.string(),
  delivery: z.enum(LESSON_DELIVERY_VALUES),
});
export type TrainingScheduleFormValues = z.infer<typeof trainingScheduleFormSchema>;

export function trainingScheduleDefaults(
  assignment: Pick<TrainingAssignmentRead, "scheduled_at" | "delivery">,
): TrainingScheduleFormValues {
  const delivery = (LESSON_DELIVERY_VALUES as readonly string[]).includes(assignment.delivery ?? "")
    ? (assignment.delivery as LessonDelivery)
    : "call";
  return { scheduledAt: toLocalDateTimeInput(assignment.scheduled_at), delivery };
}

/** Only what changed; `null` when nothing did. `scheduled_at: null` clears it back to "To do". */
export function trainingScheduleBody(
  values: TrainingScheduleFormValues,
  assignment: Pick<TrainingAssignmentRead, "scheduled_at" | "delivery">,
): TrainingAssignmentUpdate | null {
  const body: TrainingAssignmentUpdate = {};
  const scheduledAt = fromLocalDateTimeInput(values.scheduledAt);
  if (values.scheduledAt !== toLocalDateTimeInput(assignment.scheduled_at)) {
    body.scheduled_at = scheduledAt;
  }
  if (values.delivery !== assignment.delivery) body.delivery = values.delivery;
  return Object.keys(body).length > 0 ? body : null;
}
