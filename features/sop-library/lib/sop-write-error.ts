import { getApiErrorMessage } from "@/shared/lib/errors";
import { httpStatusOf } from "@/shared/lib/monitoring";

/** Where a refused SOP write (create, settings) is said. */
export type SopWriteErrorTarget =
  | { kind: "field"; field: "title" | "department_uuid"; message: string }
  /** Only with `hasRegulatoryField`: the regulatory-kind field of the settings dialog. */
  | { kind: "regulatory"; message: string }
  | { kind: "form"; message: string }
  | { kind: "toast" };

/**
 * The backend's answers to a create / PATCH, routed onto the form:
 * 409 "{Department} already has an SOP called “…”." → the title field;
 * 403 "Only the department's manager or delegate … can edit this SOP." → the
 * department field when the form has one (the caller may not write for that
 * department), else the form; 409 "“{SOP}” is already the drug and alcohol
 * policy for {company}." → the regulatory-kind field when the form has one
 * (handoff 22); 422 → a line on the form; anything else → the caller's
 * `showApiErrorToast`.
 */
export function sopWriteErrorTarget(
  error: unknown,
  {
    hasDepartmentField,
    hasRegulatoryField = false,
  }: { hasDepartmentField: boolean; hasRegulatoryField?: boolean },
): SopWriteErrorTarget {
  const status = httpStatusOf(error);
  const message = getApiErrorMessage(error, "Check the SOP's details.");
  if (status === 409 && /already has an SOP called/i.test(message)) {
    return { kind: "field", field: "title", message };
  }
  if (status === 409 && hasRegulatoryField && /drug and alcohol policy/i.test(message)) {
    return { kind: "regulatory", message };
  }
  if (status === 403) {
    return hasDepartmentField
      ? { kind: "field", field: "department_uuid", message }
      : { kind: "form", message };
  }
  if (status === 422) return { kind: "form", message };
  return { kind: "toast" };
}
