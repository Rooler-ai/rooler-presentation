import { z } from "zod";

/**
 * Settings › Hiring pipeline › Orientation topics — the Add / Edit topic dialog
 * (docs/guides/hr/08-orientation-and-hire.md, 11-settings-pipeline.md). Messages use
 * the backend's words (`_validate_topics`). The key is derived from the label on add.
 */

/** CDL endorsements a topic can depend on (backend `ENDORSEMENTS`). */
export const ORIENTATION_TOPIC_ENDORSEMENTS = ["H", "N", "P", "S", "T", "X"] as const;

export const ORIENTATION_TOPIC_LABEL_MAX = 255;

export const orientationTopicFormSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Enter the topic name.")
    .max(ORIENTATION_TOPIC_LABEL_MAX, "Keep the topic name to 255 characters."),
  required: z.boolean(),
  requires_endorsement: z.array(z.enum(ORIENTATION_TOPIC_ENDORSEMENTS)),
});

export type OrientationTopicFormValues = z.infer<typeof orientationTopicFormSchema>;
export type OrientationTopicEndorsement = (typeof ORIENTATION_TOPIC_ENDORSEMENTS)[number];
