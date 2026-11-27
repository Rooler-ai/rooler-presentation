import { z } from "zod";

/**
 * §33 "Needs a person" card forms
 * (`docs/guides/fleet/01-driver-inspections-matching.md`, "Card actions").
 * Limits mirror the backend's: dismiss reason 1–1000, answer 1–2000, link reason ≤1000.
 */

/** "Not ours" — close the card without a driver. Final. */
export const inspectionMatchDismissFormSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, "Say why no driver gets this")
    .max(1000, "Keep it under 1000 characters"),
});
export type InspectionMatchDismissFormValues = z.infer<typeof inspectionMatchDismissFormSchema>;

/** "Record their answer" — what the driver said by phone or text. */
export const inspectionMatchAnswerFormSchema = z.object({
  answer: z
    .string()
    .trim()
    .min(1, "Type what the driver answered")
    .max(2000, "Keep it under 2000 characters"),
});
export type InspectionMatchAnswerFormValues = z.infer<typeof inspectionMatchAnswerFormSchema>;

/** "Ask a driver…" — text any live company driver "were you driving?" when the evidence named nobody. */
export const inspectionMatchAskFormSchema = z.object({
  driver_uuid: z.string().min(1, "Pick a driver"),
});
export type InspectionMatchAskFormValues = z.infer<typeof inspectionMatchAskFormSchema>;

/** "Someone else…" — any live company driver, in the first or (inspections only) second seat. */
export const inspectionMatchLinkFormSchema = z.object({
  driver_uuid: z.string().min(1, "Pick a driver"),
  slot: z.enum(["first", "second"]),
  reason: z.string().trim().max(1000, "Keep it under 1000 characters"),
});
export type InspectionMatchLinkFormValues = z.infer<typeof inspectionMatchLinkFormSchema>;
