import { z } from "zod";

/**
 * Sharing a load task with colleagues (`POST /load-tasks/{uuid}/share`): 1–20
 * people of the company and an optional note of up to 500 characters (`""`
 * when blank) — the API's own limits.
 */
export const loadTaskShareSchema = z.object({
  user_uuids: z.array(z.guid()).min(1, "Pick who to send it to").max(20, "20 people at most"),
  message: z.string().trim().max(500, "Max 500 characters"),
});

export type LoadTaskShareValues = z.infer<typeof loadTaskShareSchema>;
