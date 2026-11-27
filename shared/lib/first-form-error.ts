import type { FieldErrors } from "react-hook-form";

/**
 * The first written message in a react-hook-form error tree.
 *
 * A submit that fails validation sends no request, so a form whose invalid
 * field is scrolled out of view looks like a dead button — nothing happens and
 * the network tab stays empty. Toast this alongside the inline messages so the
 * reason is on screen wherever the user is standing.
 */
export function firstFormErrorMessage(errors: FieldErrors): string | undefined {
  for (const value of Object.values(errors)) {
    if (!value) continue;
    const message = (value as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
    // Nested groups (field arrays, objects) hold their own error trees.
    if (typeof value === "object") {
      const nested = firstFormErrorMessage(value as FieldErrors);
      if (nested) return nested;
    }
  }
  return undefined;
}
