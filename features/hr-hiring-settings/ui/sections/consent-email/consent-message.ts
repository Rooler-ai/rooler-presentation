import type { SettingsProblem } from "@/shared/api/generated/models";

/** The live "12/300" counter under the custom message. */
export const consentMessageCounter = (length: number, max: number) => ({
  label: `${length}/${max}`,
  over: length > max,
});

/**
 * The preview request's `message` for the unsaved value: a blank message
 * previews the email with no custom message (`null`), as Save would store it.
 * (Leaving `message` out would preview the saved one instead.)
 */
export const previewMessageFor = (value: string | undefined): string | null =>
  value && value.trim() ? value : null;

/** The preview's `errors` as unique messages, in order. */
export const previewProblemMessages = (errors: SettingsProblem[] | undefined): string[] => [
  ...new Set((errors ?? []).map((problem) => problem.message).filter(Boolean)),
];
