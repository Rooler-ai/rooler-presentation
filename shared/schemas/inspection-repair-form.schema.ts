import { z } from "zod";

/** "Who fixed it" kinds of a roadside-inspection repair (§36) — labels live in the inspection slice. */
export const INSPECTION_REPAIRED_BY_KINDS = ["in_house", "outside_shop", "driver"] as const;

/** `repaired_by_label` is free text up to 255 characters on the backend. */
export const INSPECTION_REPAIR_LABEL_MAX = 255;
/** `note` must say at least this much. */
export const INSPECTION_REPAIR_NOTE_MIN = 5;

/**
 * How the repair is recorded: `work_order` links one of the unit's work orders
 * (its completed day, who did it, a "Repaired under WO-…" note and its
 * attachments fill whatever is left empty; the link itself is the proof), or
 * `manual` — every field typed, with a proof file.
 */
export const INSPECTION_REPAIR_MODES = ["work_order", "manual"] as const;
export type InspectionRepairMode = (typeof INSPECTION_REPAIR_MODES)[number];

/**
 * Record the repair of one roadside-inspection vehicle violation (§36,
 * `POST /safety/inspections/{uuid}/violations/{violation_uuid}/repair`,
 * `docs/guides/fleet/02-truck-inspections-repairs.md`). The rules run in the
 * backend's 422 order — date → date window → who → what was done → proof — so
 * the first message a person sees is the one the server would answer; its
 * sentence still wins if they drift. `min_date` (the inspection date) and
 * `max_date` (today) ride in the form so the window stays testable; they are
 * not sent. The proof files are uploaded first and the body carries their uuids.
 *
 * In `work_order` mode only the work order is required; the date / who / note
 * are optional overrides, checked only while `overrides_open` and only when
 * filled (empty = taken from the work order), and no file is needed.
 */
export const inspectionRepairFormSchema = z
  .object({
    mode: z.enum(INSPECTION_REPAIR_MODES),
    /** The linked work order (`work_order` mode). */
    work_order_uuid: z.string(),
    /** `work_order` mode: "Change date / who / note" is open — only then are the overrides checked and sent. */
    overrides_open: z.boolean(),
    repaired_on: z.string().trim(),
    repaired_by_kind: z.string(),
    repaired_by_label: z.string(),
    note: z.string(),
    /** The picked photos / invoices (PDF or image). */
    files: z.array(z.custom<File>((value) => value instanceof Blob)),
    /** ISO `YYYY-MM-DD` bounds of `repaired_on` — "" = no bound. Not sent. */
    min_date: z.string(),
    max_date: z.string(),
  })
  .superRefine((values, ctx) => {
    const fromWorkOrder = values.mode === "work_order";
    if (fromWorkOrder && values.work_order_uuid === "") {
      ctx.addIssue({
        code: "custom",
        path: ["work_order_uuid"],
        message: "Choose the work order the repair was done under.",
      });
    }
    // Linking a work order: the overrides count only while shown, and an empty one is the WO's.
    const checkOverrides = !fromWorkOrder || values.overrides_open;
    const required = !fromWorkOrder;

    if (values.repaired_on === "") {
      if (required) {
        ctx.addIssue({
          code: "custom",
          path: ["repaired_on"],
          message: "Enter the date it was repaired.",
        });
      }
    } else if (
      checkOverrides &&
      // ISO dates compare as strings.
      ((values.min_date !== "" && values.repaired_on < values.min_date) ||
        (values.max_date !== "" && values.repaired_on > values.max_date))
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["repaired_on"],
        message: "The repair date has to be between the inspection and today.",
      });
    }
    const kindKnown = (INSPECTION_REPAIRED_BY_KINDS as readonly string[]).includes(
      values.repaired_by_kind,
    );
    if (required ? !kindKnown : checkOverrides && values.repaired_by_kind !== "" && !kindKnown) {
      ctx.addIssue({ code: "custom", path: ["repaired_by_kind"], message: "Choose who fixed it." });
    }
    if (checkOverrides && values.repaired_by_label.trim().length > INSPECTION_REPAIR_LABEL_MAX) {
      ctx.addIssue({
        code: "custom",
        path: ["repaired_by_label"],
        message: `Keep it under ${INSPECTION_REPAIR_LABEL_MAX} characters.`,
      });
    }
    const note = values.note.trim();
    if (
      required
        ? note.length < INSPECTION_REPAIR_NOTE_MIN
        : checkOverrides && note !== "" && note.length < INSPECTION_REPAIR_NOTE_MIN
    ) {
      ctx.addIssue({ code: "custom", path: ["note"], message: "Say briefly what was done." });
    }
    // The linked work order is the proof; typed by hand, a photo or the invoice is.
    if (required && values.files.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["files"],
        message: "Attach a photo or the invoice. It backs up your signature.",
      });
    }
  });

export type InspectionRepairFormValues = z.infer<typeof inspectionRepairFormSchema>;
