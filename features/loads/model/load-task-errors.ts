import { getApiErrorMessage, isValidationError } from "@/shared/lib/errors";

const ASSIGNEE_RULE = /assignee|member of (this|the) company|user_uuids/i;

/**
 * The 422 a task write gets when an assignee is not a member of the LOAD's
 * company (a task is written in its load's company, never the selection's) —
 * the form shows it on the assignees field instead of a toast. `null` for any
 * other error.
 */
export const getAssigneeMembershipError = (error: unknown): string | null => {
  if (!isValidationError(error)) return null;
  const message = getApiErrorMessage(error, "");
  return ASSIGNEE_RULE.test(message) ? message : null;
};
