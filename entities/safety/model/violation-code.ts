/**
 * A violation code FMCSA's list doesn't carry (`code_listed: false`, safety
 * handoff 18 §1) — a state code, or a typo on the report. Typed-in violations
 * are never refused, so the screens only point it out.
 */
export const CODE_NOT_LISTED_HINT = "Not on FMCSA's list: check the report";

/** `code_listed === false`; `true` / absent (older reads) = nothing to point out. */
export const isCodeNotListed = (violation: { code_listed?: boolean | null }): boolean =>
  violation.code_listed === false;
