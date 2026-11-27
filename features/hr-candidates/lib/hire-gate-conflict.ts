import { isAxiosError } from "axios";

/**
 * The reasons a Move to Active 409 names when the hire gate refuses (guide 02,
 * "Errors"): `{"detail": {"message": "Move to Active is blocked", "reasons":
 * [...], "open_steps": [...]}}` — each reason is written for the recruiter
 * ("Hire date is missing", "2 other steps are still open: …"). Every other
 * refusal of the command is a plain string `detail`, which reads as `null`.
 */
/** A Move to Active 409 that asks for a re-hire override, told by the backend's sentence. */
export const asksForRehireOverride = (error: unknown): boolean => {
  if (!isAxiosError(error) || error.response?.status !== 409) return false;
  const detail = (error.response.data as { detail?: unknown } | undefined)?.detail;
  return typeof detail === "string" && detail.includes("To re-hire anyway");
};

export const getHireGateConflict = (error: unknown): string[] | null => {
  if (!isAxiosError(error) || error.response?.status !== 409) return null;

  const detail = (error.response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail !== "object" || detail === null) return null;

  const { reasons } = detail as { reasons?: unknown };
  if (!Array.isArray(reasons)) return null;
  const written = reasons.filter((reason): reason is string => typeof reason === "string");
  return written.length > 0 ? written : null;
};
