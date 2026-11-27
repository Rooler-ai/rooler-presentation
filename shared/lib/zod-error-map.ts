import { z } from "zod";

/**
 * App-wide fallback wording for zod issues that carry no message of their own.
 *
 * zod 4 rewrote the built-in messages for machines, not people: a field left
 * empty now reads "Invalid input: expected string, received undefined" where
 * zod 3 said "Required", and `z.guid()` says "Invalid GUID". A schema's own
 * message always wins — this only fills in for the schemas that relied on the
 * old defaults. Returning `undefined` hands the issue back to zod's default.
 *
 * Imported for its side effect by the root client provider (forms validate in
 * the browser) and by the vitest setup, so tests see what users see.
 */
z.config({
  customError: (issue) => {
    if (issue.code === "invalid_type" && (issue.input === undefined || issue.input === null)) {
      return "Required";
    }
    if (issue.code === "invalid_type" && issue.expected === "number") return "Must be a number";
    // `.min(1)` on a string is how most schemas here spell "required".
    if (issue.code === "too_small" && issue.origin === "string" && issue.minimum === 1) {
      return "Required";
    }
    if (issue.code === "invalid_format" && issue.format === "guid") return "Invalid ID";
    return undefined;
  },
});
