import { z } from "zod";

import { companyUuidSchema } from "@/shared/tenancy";

import { IssueStatusEnum, type IssueCreate, type IssueRead } from "./types";

/**
 * Create/edit form for a fleet issue. Tracking/recurrence moved to the separate
 * Maintenance entity — issues are now simple (asset + procedure + assignee + due
 * date + status + tasks).
 */
export const issueFormSchema = z
  .object({
    /**
     * The company the issue is filed under — the create form's first field
     * under several selected companies; on edit, the issue's own (read-only).
     * The unit picker lists that company's units only.
     */
    company_uuid: companyUuidSchema(true),
    title: z.string().trim().min(1, "Name is required"),
    status: z.enum([
      IssueStatusEnum.open,
      IssueStatusEnum.in_progress,
      IssueStatusEnum.resolved,
      IssueStatusEnum.closed,
    ]),
    note: z.string().optional().default(""),

    // Asset (backend requires EXACTLY ONE of truck/trailer).
    unit_type: z.enum(["truck", "trailer"]).default("truck"),
    unit_uuid: z.string().min(1, "Select a truck or trailer"),

    assignee_uuid: z.string().optional().default(""),
    procedure_category_uuid: z.string().optional().default(""),
    procedure_uuid: z.string().optional().default(""),
    /**
     * Optional link to the work order that will do the repair. Genuinely
     * optional — the only exactly-one rule on an issue is truck/trailer, which
     * `unit_type` + `unit_uuid` already model.
     */
    work_order_uuid: z.string().optional().default(""),
    /** `yyyy-mm-dd` from the date input (empty = unset). */
    due_date: z.string().optional().default(""),

    /**
     * Where the truck was when the problem was logged. Optional at create time —
     * a dispatcher logging an issue from a phone call often has no address yet —
     * but the API stores the pin as a pair and 400s on half of one, so the refine
     * below is a real backend rule. Repair-shop search on the issue is gated on
     * this pin existing.
     */
    latitude: z.string().optional().default(""),
    longitude: z.string().optional().default(""),
  })
  .superRefine((values, ctx) => {
    // The picker writes both halves at once, so this only fires on a value that
    // reached the draft some other way — a seeded issue with a half-pin, or a
    // future caller. Hang it on the half that is MISSING.
    if (Boolean(values.latitude.trim()) !== Boolean(values.longitude.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Latitude and longitude go together",
        path: [values.latitude.trim() ? "longitude" : "latitude"],
      });
    }
  });

export type IssueFormValues = z.infer<typeof issueFormSchema>;

export const ISSUE_STATUS_OPTIONS: { value: IssueFormValues["status"]; label: string }[] = [
  { value: IssueStatusEnum.open, label: "Open" },
  { value: IssueStatusEnum.in_progress, label: "In Progress" },
  { value: IssueStatusEnum.resolved, label: "Resolved" },
  { value: IssueStatusEnum.closed, label: "Closed" },
];

export function issueToFormValues(issue: IssueRead | null): IssueFormValues {
  return {
    company_uuid: issue?.company?.uuid ?? "",
    title: issue?.title ?? "",
    status: issue?.status ?? IssueStatusEnum.open,
    note: issue?.note ?? "",
    unit_type: issue?.trailer ? "trailer" : "truck",
    unit_uuid: issue?.trailer?.uuid ?? issue?.truck?.uuid ?? "",
    assignee_uuid: issue?.assignee?.uuid ?? "",
    procedure_category_uuid: issue?.procedure_category?.uuid ?? "",
    procedure_uuid: issue?.procedure?.uuid ?? "",
    work_order_uuid: issue?.work_order?.uuid ?? "",
    due_date: issue?.due_date ? issue.due_date.slice(0, 10) : "",
    latitude: issue?.latitude == null ? "" : String(issue.latitude),
    longitude: issue?.longitude == null ? "" : String(issue.longitude),
  };
}

const orNull = (s: string) => (s.trim() ? s.trim() : null);

/**
 * Form → API payload (valid for both create and update; update ignores `tasks`).
 * No `company_uuid`: the create adds it through `withCompanyUuid`, an update
 * never moves an issue.
 */
export function issueFormValuesToRequest(values: IssueFormValues): IssueCreate {
  return {
    title: values.title.trim(),
    status: values.status,
    note: orNull(values.note),
    truck_uuid: values.unit_type === "truck" ? orNull(values.unit_uuid) : null,
    trailer_uuid: values.unit_type === "trailer" ? orNull(values.unit_uuid) : null,
    assignee_uuid: orNull(values.assignee_uuid),
    procedure_category_uuid: orNull(values.procedure_category_uuid),
    procedure_uuid: orNull(values.procedure_uuid),
    work_order_uuid: orNull(values.work_order_uuid),
    due_date: orNull(values.due_date),
    // Both or neither — the schema's refine has already rejected half a pair,
    // so an empty latitude here means "no pin", not "clear the latitude".
    latitude: values.latitude.trim() ? Number(values.latitude) : null,
    longitude: values.longitude.trim() ? Number(values.longitude) : null,
  };
}
