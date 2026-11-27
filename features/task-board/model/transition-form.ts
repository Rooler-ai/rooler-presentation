/**
 * The transition / step form's values ↔ the request bodies. The form itself is
 * `TaskTransitionDialog`; its schema is `taskTransitionFormSchema` (shared/schemas).
 */
import type { TaskTransitionRequest } from "@/shared/api/generated/models";
import { TASK_TRANSITION_OWN_FIELDS, type TaskTransitionFormValues } from "@/shared/schemas";

const isOwnField = (key: string): key is (typeof TASK_TRANSITION_OWN_FIELDS)[number] =>
  (TASK_TRANSITION_OWN_FIELDS as readonly string[]).includes(key);

/** The keys of `requires` that are not `reason` / `note` — each a text field of its own. */
export const extraFieldKeys = (requires: readonly string[]): string[] => [
  ...new Set(requires.filter((key) => key.trim() !== "" && !isOwnField(key))),
];

/** An empty form for `requires`. */
export const transitionFormDefaults = (requires: readonly string[]): TaskTransitionFormValues => ({
  reason: "",
  note: "",
  fields: Object.fromEntries(extraFieldKeys(requires).map((key) => [key, ""])),
  requires: [...requires],
});

/** The other fields, trimmed, the empty ones left out. */
const filledFields = (values: TaskTransitionFormValues): Record<string, string> =>
  Object.fromEntries(
    Object.entries(values.fields)
      .map(([key, value]) => [key, value.trim()] as const)
      .filter(([, value]) => value !== ""),
  );

/** `POST /tasks/{uuid}/transition` — only what was filled in. */
export function transitionRequestBody(
  toState: string,
  values: TaskTransitionFormValues,
): TaskTransitionRequest {
  const reason = values.reason.trim();
  const note = values.note.trim();
  const fields = filledFields(values);
  return {
    to_state: toState,
    ...(reason ? { reason } : {}),
    ...(note ? { note } : {}),
    ...(Object.keys(fields).length ? { fields } : {}),
  };
}

/** A `call_action` step's body: each filled field by its own key, flat. */
export function actionRequestBody(values: TaskTransitionFormValues): Record<string, string> {
  const reason = values.reason.trim();
  const note = values.note.trim();
  return {
    ...(reason ? { reason } : {}),
    ...(note ? { note } : {}),
    ...filledFields(values),
  };
}
