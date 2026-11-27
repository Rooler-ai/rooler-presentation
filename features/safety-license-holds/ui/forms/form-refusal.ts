import type { FieldValues, Path, UseFormReturn } from "react-hook-form";

import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";

/**
 * A refused write (409 wrong state, 422 input) has already been toasted by the
 * mutation; this also puts the backend's sentence under `field` (the date the
 * 422 is about, usually), so it stays visible while the form is open.
 */
export function showRefusalUnder<TValues extends FieldValues>(
  error: unknown,
  form: UseFormReturn<TValues>,
  field: Path<TValues>,
): void {
  const status = httpStatusOf(error);
  if (status !== 409 && status !== 422) return;
  const message = getApiErrorMessage(error, "");
  if (message) form.setError(field, { type: "server", message });
}
