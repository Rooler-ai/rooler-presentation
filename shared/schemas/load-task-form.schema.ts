import { z } from "zod";

/**
 * Inline create form of the load page's Tasks board (Figma 4635:81224): the
 * required `title` (255 max on the API), a "Description" that goes out as
 * `note` (`""` when blank), the labels, the assignees and the stop or trip
 * the task is for. `labels` are already trimmed and lower-cased by the picker;
 * `assignee_uuids` is the whole list (up to 20, the API's cap — `[]` for
 * nobody); a stop or trip uuid is `""` when none is picked, and at most one of
 * `waypoint_uuid` / `trip_uuid` is set (the API rejects both).
 */
export const loadTaskFormSchema = z.object({
  title: z.string().trim().min(1, "Write the task").max(255, "Max 255 characters"),
  note: z.string().trim(),
  labels: z.array(z.string()),
  assignee_uuids: z.array(z.guid()).max(20, "20 people at most"),
  waypoint_uuid: z.union([z.guid(), z.literal("")]),
  trip_uuid: z.union([z.guid(), z.literal("")]),
});

export type LoadTaskFormValues = z.infer<typeof loadTaskFormSchema>;
