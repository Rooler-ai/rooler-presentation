import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";

/**
 * What a failed analytics report should say.
 *
 * 403 is a routine outcome on this hub, not an exceptional one: the section is
 * guarded by `analytics:read`, but individual reports can sit behind narrower
 * permissions. The axios interceptor treats 401/403 as a breadcrumb rather than
 * an event (docs/guides/error-handling.md), so nothing is toasted and nothing
 * reaches Sentry — if the card doesn't say it, the refusal is invisible and
 * reads as "no data yet".
 *
 * That distinction is the point: an empty period and a refused request look
 * identical in a table, and only one of them is the user's to fix. Pass
 * `permission` ONLY for a report behind a narrower grant than the section's own
 * — naming the wrong permission sends someone chasing a grant they already have.
 */
export const analyticsReportErrorMessage = (
  error: unknown,
  options: { permission?: string } = {},
): string => {
  if (httpStatusOf(error) === 403) {
    return options.permission
      ? `You don't have access to this report. Ask an owner or admin for the ${options.permission} permission.`
      : "You don't have access to this report.";
  }
  return getApiErrorMessage(error, "Couldn't load this report.");
};

/** The narrower grant the recruiter-call reports sit behind (owner/admin only). */
export const RECRUITER_CALLS_PERMISSION = "analytics_recruiter_calls:read";
