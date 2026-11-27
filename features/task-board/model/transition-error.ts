/**
 * Reading the backend's typed-task refusals.
 *
 * - A **move** of a typed task across categories whose transition needs fields
 *   answers `422 {"detail": "Pick a reason to dismiss", "to_state": "dismissed",
 *   "requires": ["reason"]}` — the board then opens the transition's form and
 *   completes it with `POST /tasks/{uuid}/transition`. The same three keys
 *   inside an object `detail` are read too, in case the backend nests them.
 *   A 422 without `to_state` (no transition, or several) is an ordinary failure.
 * - A **transition** or a `call_action` that refuses a field answers 422 with a
 *   sentence or Pydantic's `[{loc, msg}]` — mapped onto the form's fields.
 */
import { isAxiosError } from "axios";

import { ApiError } from "@/shared/lib";

/** What a move needs before it can happen. */
export interface TransitionRequired {
  /** The backend's sentence ("Pick a reason to dismiss"). */
  detail: string;
  /** The state the transition reaches. */
  toState: string;
  /** The fields the transition asks for (`reason`, `note`, anything else → `fields`). */
  requires: string[];
}

/** The 422's JSON body, whether the error is the raw axios one or our normalised `ApiError`. */
function body422(error: unknown): Record<string, unknown> | null {
  if (isAxiosError(error)) {
    if (error.response?.status !== 422) return null;
    const data: unknown = error.response.data;
    return typeof data === "object" && data !== null ? (data as Record<string, unknown>) : null;
  }
  if (error instanceof ApiError && error.statusCode === 422) return body422(error.originalError);
  return null;
}

const stringList = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string" && item.trim() !== "")
    : [];

/** A move's "this needs a transition form" 422, or `null` for anything else. */
export function parseTransitionRequired(error: unknown): TransitionRequired | null {
  const body = body422(error);
  if (!body) return null;
  const nested =
    typeof body.detail === "object" && body.detail !== null && !Array.isArray(body.detail)
      ? (body.detail as Record<string, unknown>)
      : null;
  const source = typeof body.to_state === "string" ? body : nested;
  const toState = source?.to_state;
  if (typeof toState !== "string" || !toState.trim()) return null;
  const sentence =
    typeof body.detail === "string"
      ? body.detail
      : typeof nested?.message === "string"
        ? nested.message
        : typeof nested?.detail === "string"
          ? nested.detail
          : "";
  return { detail: sentence.trim(), toState, requires: stringList(source?.requires) };
}

/** One server refusal placed on the form: a `requires` key, or `root` for the form as a whole. */
export interface RequiredFieldError {
  field: string;
  message: string;
}

/**
 * A transition's (or a `call_action`'s) 422 as form errors over `fields` (the
 * `requires` keys): a Pydantic entry goes to the field its `loc` names, else
 * to `root`; a sentence goes to `root`. `null` for anything that is not a 422
 * with something to say — the caller toasts it.
 */
export function requiredFieldErrors(
  error: unknown,
  fields: readonly string[],
): RequiredFieldError[] | null {
  const body = body422(error);
  if (!body) return null;
  const { detail } = body;
  if (typeof detail === "string" && detail.trim()) {
    return [{ field: "root", message: detail.trim() }];
  }
  if (Array.isArray(detail)) {
    const errors = detail.flatMap((item): RequiredFieldError[] => {
      if (typeof item !== "object" || item === null) return [];
      const { loc, msg } = item as { loc?: unknown; msg?: unknown };
      if (typeof msg !== "string" || !msg.trim()) return [];
      const message = msg.replace(/^Value error,\s*/i, "");
      const key = Array.isArray(loc)
        ? loc.find((part): part is string => typeof part === "string" && fields.includes(part))
        : undefined;
      return [{ field: key ?? "root", message }];
    });
    return errors.length ? errors : null;
  }
  if (typeof detail === "object" && detail !== null) {
    const { message } = detail as { message?: unknown };
    if (typeof message === "string" && message.trim()) {
      return [{ field: "root", message: message.trim() }];
    }
  }
  return null;
}
