import { z } from "zod";

import {
  DataQAnswer,
  Frequency,
  InspectionLevel,
  InspectionType,
} from "@/shared/api/generated/models";

/** Selected entity uuid, or `null` when nothing is picked. */
const entityRef = z
  .union([z.guid(), z.literal("")])
  .nullable()
  .optional();

/**
 * A picker that must hold something. The empty entity field reads `""` (what
 * `EditEntityField` writes when cleared), so the uuid check is what reports the
 * field as missing — hence one message for both "empty" and "not a uuid".
 */
const requiredEntityRef = (message: string) => z.guid(message);

/**
 * Create-inspection form. Enums are reused from the Orval-generated contract
 * (`InspectionCreate`) so the form stays in sync after regeneration.
 *
 * The required set now mirrors the backend's own DOT-form rule (see
 * `InspectionCreate`'s doc comment): a report can't be filed without a date, a
 * place (`location`, `city`, `state`), a level, and the unit and driver that
 * were inspected. `inspection_level` stays nullable at the type level (there
 * is no "empty" `InspectionLevel` member to default to, unlike the `""` the
 * required entity refs start from) — the `superRefine` below is what actually
 * enforces it, matching the picker's "starts unpicked" UX.
 */
/**
 * One cited regulation. `code` is the only thing the backend insists on, so a
 * row is only sent once it has one — see the create schema's refine.
 */
const inspectionViolationSchema = z.object({
  code: z.string(),
  description: z.string(),
  unit: z.string(),
  out_of_service: z.boolean(),
  fine_amount: z.string(),
});

export type InspectionViolationFormValues = z.infer<typeof inspectionViolationSchema>;

export const emptyInspectionViolation: InspectionViolationFormValues = {
  code: "",
  description: "",
  unit: "",
  out_of_service: false,
  fine_amount: "",
};

export const createInspectionFormSchema = z
  .object({
    first_driver_uuid: requiredEntityRef("First driver is required"),
    second_driver_uuid: entityRef,
    truck_uuid: requiredEntityRef("Truck is required"),
    trailer_uuid: entityRef,
    load_uuid: entityRef,
    type: z.nativeEnum(InspectionType),
    frequency: z.nativeEnum(Frequency).nullable().optional(),
    inspection_level: z.nativeEnum(InspectionLevel).nullable(),
    data_q: z.nativeEnum(DataQAnswer).nullable().optional(),
    inspection_date: z.string().min(1, "Inspection date is required"),
    due_date: z.string().optional(),
    expires: z.string().optional(),
    court_date: z.string().optional(),
    court_time: z.string().optional(),
    location: z.string().trim().min(1, "Location is required").max(255),
    city: z.string().trim().min(1, "City is required").max(100),
    state: z
      .string()
      .trim()
      .min(1, "State is required")
      .max(100)
      .refine((s) => /^[A-Za-z]{2}$/.test(s), { message: "2-letter state code" }),
    note: z.string().optional(),
    violation_found: z.boolean(),
    fee_is_percent: z.boolean(),
    // Typed, not picked, so anything can land here. Left unchecked, a stray
    // character became `Number(…)` → `NaN` → `null` on the wire, and the backend
    // answered "Decimal input should be an integer, float, string or Decimal".
    fee_value: z
      .string()
      .trim()
      .refine((value) => value === "" || Number.isFinite(Number(value)), {
        message: "Enter a number",
      })
      .optional(),

    // The grid the create page fills in. Replace-semantics on the backend, so
    // the mapper only sends the list once it has rows — an edit that never
    // renders it must not wipe what is stored.
    violations: z.array(inspectionViolationSchema),
  })
  .superRefine((values, ctx) => {
    if (values.inspection_level === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["inspection_level"],
        message: "Inspection level is required",
      });
    }

    // A violation is identified by the regulation it cites; the rest of the row
    // is optional colour. A row with a fine but no code would be rejected by
    // the backend, so it is caught on the row that needs fixing.
    values.violations.forEach((violation, index) => {
      const touched =
        violation.description.trim() ||
        violation.unit.trim() ||
        violation.fine_amount.trim() ||
        violation.out_of_service;
      if (touched && !violation.code.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["violations", index, "code"],
          message: "Enter the code cited",
        });
      }
    });
  });

export type CreateInspectionFormValues = z.infer<typeof createInspectionFormSchema>;

/**
 * Auto-create form — the AI extraction tab. The DOT report carries everything:
 * the backend reads the report number, the date, the level, the location and
 * the full violation grid off it, then computes severity, out-of-service state
 * and the fine total from those rows.
 *
 * The pickers are overrides: the extraction matches the driver by licence number
 * and a unit by VIN or unit number, exactly or not at all — two candidates
 * resolve to nothing rather than a guess, because the wrong answer puts a CSA
 * violation on the wrong person's record. The driver is required, and so is one
 * of the two units, since an inspection is always of someone and something;
 * which unit depends on what was looked at.
 *
 * The load is never required — plenty of inspections (a roadside check, a shop
 * pull-in) happen with no load attached. When picked it travels with the same
 * create call; an unknown one — or another company's — comes back as a 422.
 */
export const autoCreateInspectionFormSchema = z
  .object({
    files: z.array(z.any()).min(1, "Attach the inspection report"),
    first_driver_uuid: z.string().min(1, "Select a driver").guid("Select a driver"),
    // Plain strings rather than `.optional().default("")`: the form seeds each
    // with "", and a defaulted field's input type would drift from its output
    // type, which is what forces the resolver casts elsewhere.
    truck_uuid: z.string(),
    trailer_uuid: z.string(),
    load_uuid: entityRef,
  })
  .superRefine((values, ctx) => {
    if (values.truck_uuid.trim() || values.trailer_uuid.trim()) return;
    // The message hangs off the truck, the field an operator reaches for first;
    // both pickers sit one under the other, so it reads for the pair.
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["truck_uuid"],
      message: "Select a truck or a trailer",
    });
  });

export type AutoCreateInspectionFormValues = z.infer<typeof autoCreateInspectionFormSchema>;

export const autoCreateInspectionFormDefaults: AutoCreateInspectionFormValues = {
  files: [],
  first_driver_uuid: "",
  truck_uuid: "",
  trailer_uuid: "",
  load_uuid: "",
};
