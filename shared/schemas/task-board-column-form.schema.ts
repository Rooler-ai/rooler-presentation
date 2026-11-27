import { z } from "zod";

/** A column's kind — `done` stamps the cards moved into it completed (the API keeps `is_done` in sync). */
export const TASK_COLUMN_CATEGORIES = ["todo", "in_progress", "done"] as const;
export type TaskColumnCategory = (typeof TASK_COLUMN_CATEGORIES)[number];

/**
 * A column of the organization's task board (`POST` / `PATCH /task-board/columns`):
 * a name unique on the board (80 max on the API) and its category.
 */
export const taskBoardColumnFormSchema = z.object({
  name: z.string().trim().min(1, "Name the column").max(80, "Max 80 characters"),
  category: z.enum(TASK_COLUMN_CATEGORIES, { message: "Pick a category" }),
});

export type TaskBoardColumnFormValues = z.infer<typeof taskBoardColumnFormSchema>;
