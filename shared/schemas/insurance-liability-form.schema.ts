import { z } from "zod";

/**
 * FMCSA liability watch forms (`docs/guides/fleet/07-insurance-liability-watch.md`).
 * Confirming the FMCSA-filled coverage uses `insuranceCoverageConfirmFormSchema`
 * (insurance-coverage-form.schema.ts) — one confirm form for both tabs.
 * Free text is trimmed; empty optional fields are sent as omitted.
 */

const optionalText = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters`);

/** "It's active" — the company's auto liability coverage that is in force, and a note. */
export const liabilityActiveAnswerFormSchema = z.object({
  coverage_uuid: z.string().min(1, "Pick the auto liability coverage that is active"),
  note: optionalText(2000),
});
export type LiabilityActiveAnswerFormValues = z.infer<typeof liabilityActiveAnswerFormSchema>;
