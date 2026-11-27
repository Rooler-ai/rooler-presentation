import { z } from "zod";

import { companyUuidSchema } from "@/shared/tenancy/company-uuid-schema";

/**
 * A card of the organization's task board (`POST /tasks`, `PATCH /tasks/{uuid}`) — one
 * form for the "New task" dialog and for the card's edit. `column_uuid` is the
 * column a NEW card lands in (`""` = the leftmost); an edit ignores it, a card
 * changes column by being moved. `description` is markdown (`""` when blank); `labels` are already
 * trimmed and lower-cased by the picker (20 at most); `assignee_uuids` is the
 * whole list (up to 20 — `[]` for nobody); a date is ISO `yyyy-mm-dd` or `""`;
 * `department_uuid` is `""` for a card that belongs to no department, and
 * `company_uuid` `""` for an organization-wide card (every member sees it). The API
 * rejects a due date before the start date, so the form does first.
 */
export const taskBoardTaskFormSchema = z
  .object({
    title: z.string().trim().min(1, "Write the task").max(255, "Max 255 characters"),
    description: z.string().trim(),
    column_uuid: z.union([z.guid(), z.literal("")]),
    labels: z.array(z.string()).max(20, "20 labels at most"),
    assignee_uuids: z.array(z.guid()).max(20, "20 people at most"),
    priority: z.enum(["low", "medium", "high", "urgent"]),
    start_date: z.union([z.iso.date(), z.literal("")]),
    due_date: z.union([z.iso.date(), z.literal("")]),
    department_uuid: z.union([z.guid(), z.literal("")]),
    company_uuid: companyUuidSchema(false),
  })
  .refine((v) => !v.start_date || !v.due_date || v.due_date >= v.start_date, {
    path: ["due_date"],
    message: "Due date is before the start date",
  });

export type TaskBoardTaskFormValues = z.infer<typeof taskBoardTaskFormSchema>;
