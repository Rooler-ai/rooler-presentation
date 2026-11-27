import type { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";

import { getDuplicateNumberError } from "@/shared/lib/errors";

/**
 * The fields the backend names in a duplicate-broker 409
 * (`duplicate_broker_name` on `name`, `duplicate_mc_number` on `mc_number`);
 * both broker forms (create, detail edit) spell them the same way.
 */
const DUPLICATE_BROKER_FIELDS: ReadonlySet<string> = new Set(["name", "mc_number"]);

/**
 * Lands a duplicate name / MC number 409 on the field it names, so the user
 * fixes it where they typed it instead of hunting for it after a toast.
 * `false` for any other error (or a field this form does not have) — the
 * caller falls through to its toast.
 */
export const setDuplicateBrokerError = <T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
): boolean => {
  const duplicate = getDuplicateNumberError(error);
  if (!duplicate || !DUPLICATE_BROKER_FIELDS.has(duplicate.field)) return false;
  setError(duplicate.field as FieldPath<T>, { type: "server", message: duplicate.message });
  return true;
};
