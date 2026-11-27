import { z } from "zod";

/**
 * The fields a typed task's transition (`POST /tasks/{uuid}/transition`) or a
 * `call_action` next step asks for — named by the backend in `requires`
 * (`GET /tasks/types`, the move's 422, or the step itself), so the form is
 * built from that list: `reason` and `note` are their own boxes, any other key
 * is a text field under `fields`. A key in `requires` must be filled; the rest
 * are optional. The backend still decides (a 422 lands on the field it names).
 */

export const TASK_TRANSITION_REASON_MAX = 2000;
export const TASK_TRANSITION_NOTE_MAX = 4000;
/** The longest `requires` field a step takes today: an inspection match's `answer` (2000). */
export const TASK_TRANSITION_FIELD_MAX = 2000;

/** The two keys with their own boxes; everything else in `requires` goes to `fields`. */
export const TASK_TRANSITION_OWN_FIELDS = ["reason", "note"] as const;

export const taskTransitionFormSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .max(
        TASK_TRANSITION_REASON_MAX,
        `Keep the reason to ${TASK_TRANSITION_REASON_MAX} characters.`,
      ),
    note: z
      .string()
      .trim()
      .max(TASK_TRANSITION_NOTE_MAX, `Keep the note to ${TASK_TRANSITION_NOTE_MAX} characters.`),
    /** Any other `requires` key, as typed. */
    fields: z.record(
      z.string(),
      z
        .string()
        .trim()
        .max(TASK_TRANSITION_FIELD_MAX, `Keep it to ${TASK_TRANSITION_FIELD_MAX} characters.`),
    ),
    /** The keys that must be filled — the backend's `requires`. Not sent. */
    requires: z.array(z.string()),
  })
  .superRefine((values, ctx) => {
    for (const key of values.requires) {
      if (key === "reason") {
        if (values.reason === "") {
          ctx.addIssue({ code: "custom", path: ["reason"], message: "Give a reason." });
        }
      } else if (key === "note") {
        if (values.note === "") {
          ctx.addIssue({ code: "custom", path: ["note"], message: "Write a note." });
        }
      } else if (!values.fields[key]?.trim()) {
        ctx.addIssue({ code: "custom", path: ["fields", key], message: "Fill this in." });
      }
    }
  });

export type TaskTransitionFormValues = z.infer<typeof taskTransitionFormSchema>;
