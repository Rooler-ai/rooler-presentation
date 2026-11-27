import { z } from "zod";

/**
 * Fleet issue detail page edit form — mapped ⇄ record by
 * `features/fleet-issues/lib/issue-edit-forms.ts`. Same draft-friendly
 * convention as `edit-truck-form.schema.ts` / `edit-work-order-form.schema.ts`:
 * every field is a string, `""` means "not set" and the diff mapper turns that
 * into `null`.
 *
 * One schema, not one per card: an issue is a single record behind a single
 * PATCH, so splitting it would only buy the page several ways to be half-saved.
 */

/**
 * A coordinate half, bounded for real. Deliberately NOT
 * `edit-work-order-form.schema.ts`'s `optionalNonNegativeNumber`: that one
 * rejects negative latitudes, i.e. the entire southern hemisphere, and only
 * gets away with it because work orders are US repair shops. It also accepts
 * 5000, which Google's geocoder never produces but a paste can.
 */
const coordinate = (max: number) =>
  z
    .string()
    .trim()
    .refine(
      (value) => value === "" || (Number.isFinite(Number(value)) && Math.abs(Number(value)) <= max),
      "Enter a valid coordinate",
    );

const optionalUuid = z.string().optional().default("");

export const editIssueDetailFormSchema = z
  .object({
    title: z.string().trim().min(1, "Name is required"),
    status: z.enum(["open", "in_progress", "resolved", "closed"]),
    note: z.string().optional().default(""),

    /**
     * The API takes EXACTLY ONE of truck_uuid / trailer_uuid and 422s on both
     * or neither. Modelling the choice as a type plus one id — the same shape
     * the create form uses — makes that rule unrepresentable in the draft,
     * rather than something two independent pickers have to be trusted to
     * maintain between them.
     */
    unit_type: z.enum(["truck", "trailer"]),
    unit_uuid: z.string().min(1, "Select a truck or trailer"),

    assignee_uuid: optionalUuid,
    driver_uuid: optionalUuid,
    procedure_category_uuid: optionalUuid,
    procedure_uuid: optionalUuid,
    work_order_uuid: optionalUuid,
    /** `yyyy-mm-dd` from the date input (empty = unset). */
    due_date: z.string().optional().default(""),

    /**
     * Where the truck was when the problem was logged. The API stores the pin
     * as a pair and 400s on half of one, so the refine below is a real backend
     * rule, not a nicety — and clearing the pin means sending BOTH as null.
     * Repair-shop search on the issue is gated on this pin existing.
     */
    latitude: coordinate(90),
    longitude: coordinate(180),
  })
  .superRefine((values, ctx) => {
    // Hang the message on the half that is MISSING — that is the input the
    // operator still has to fill, so the error sits where the fix is.
    if (Boolean(values.latitude.trim()) !== Boolean(values.longitude.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Latitude and longitude go together",
        path: [values.latitude.trim() ? "longitude" : "latitude"],
      });
    }
  });

export type EditIssueDetailFormValues = z.infer<typeof editIssueDetailFormSchema>;

/** The pin half of the form, for the mappers that only care about coordinates. */
export type IssueLocationFormValues = Pick<EditIssueDetailFormValues, "latitude" | "longitude">;
