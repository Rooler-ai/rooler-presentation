import { z } from "zod";

import { ClaimCreateClaimType } from "@/shared/api/generated/models";

/** `ClaimCreate.direction` (handoff 06 §52): who owes whom. */
export const CLAIM_DIRECTION_OPTIONS = [
  { value: "against_us", label: "Claimed against us" },
  { value: "recovery", label: "We’re recovering" },
  { value: "own", label: "Our own loss" },
] as const;

/** `ClaimCreate.claim_type` — the fixed kinds (BAC-563 #2); the kind picks the stages. */
export type ClaimTypeValue = NonNullable<ClaimCreateClaimType>;

export const CLAIM_TYPE_OPTIONS: ReadonlyArray<{ value: ClaimTypeValue; label: string }> = [
  { value: ClaimCreateClaimType.auto_liability, label: "Auto liability" },
  { value: ClaimCreateClaimType.physical_damage, label: "Physical damage" },
  { value: ClaimCreateClaimType.cargo, label: "Cargo loss or damage" },
  { value: ClaimCreateClaimType.driver_injury, label: "Driver injury" },
];

const CLAIM_TYPE_VALUES = new Set<string>(CLAIM_TYPE_OPTIONS.map((option) => option.value));

/** Driver injury: is the driver an employee (on the OSHA log) or an owner-operator. */
export const CLAIM_INJURY_EMPLOYMENT_OPTIONS = [
  { value: "employee", label: "Employee" },
  { value: "owner_operator", label: "Owner-operator" },
] as const;

/** Driver injury: who covers the driver. */
export const CLAIM_INJURY_COVERAGE_OPTIONS = [
  { value: "workers_comp", label: "Workers’ comp" },
  { value: "occupational_accident", label: "Occupational accident" },
] as const;

const optionalRef = z
  .union([z.guid(), z.literal("")])
  .nullable()
  .optional();

const optionalAmount = z
  .string()
  .trim()
  .optional()
  .refine(
    (value) => !value || (Number.isFinite(Number(value)) && Number(value) >= 0),
    "Enter an amount of 0 or more",
  );

/**
 * The manual create form (BAC-563 / FRONTEND-320). A claim starts open at its
 * kind's first stage — no Status or Stage field; "Entered late?" picks a
 * later stage (`start_stage_key`). The claim number is Rooler's
 * (`CLM-YYYY-NNNN`): a number typed in "Claim ID" is kept as
 * `external_number`. One amount (`amount_claimed`, or `amount_recovering` on a
 * recovery claim) and one party, the claimant — the other parties are added on
 * the claim page.
 *
 * `file_ref` is the file the claim joins: `crash:{uuid}` (the crash's incident
 * file) or `file:{uuid}` (an incident file, prefilled when coming from one).
 */
export const claimCreateFormSchema = z
  .object({
    external_number: z.string().trim().optional(),
    claim_type: z.string().refine((value) => CLAIM_TYPE_VALUES.has(value), "Pick the claim type"),
    direction: z.enum(["against_us", "recovery", "own"]),
    title: z.string().trim().optional(),

    file_ref: z.string().optional(),

    incident_date: z.string().trim().min(1, "Incident date is required"),
    incident_time: z.string().optional(),
    next_action_date: z.string().optional(),
    received_at: z.string().optional(),
    lat: z.number().nullable().optional(),
    lng: z.number().nullable().optional(),
    full_address: z.string().optional(),
    load_uuid: optionalRef,

    first_driver_uuid: optionalRef,
    second_driver_uuid: optionalRef,
    truck_uuid: optionalRef,
    trailer_uuid: optionalRef,

    claimant_contact_uuid: optionalRef,
    claimant_name: z.string().trim().optional(),
    claimant_organization: z.string().trim().optional(),
    claimant_phone_or_email: z.string().trim().optional(),

    amount_claimed: optionalAmount,
    amount_recovering: optionalAmount,

    entered_late: z.boolean(),
    start_stage_key: z.string().optional(),

    injury_description: z.string().trim().optional(),
    first_care: z.string().trim().optional(),
    hospitalized: z.boolean(),
    employment: z.union([z.enum(["employee", "owner_operator"]), z.literal("")]).optional(),
    coverage: z
      .union([z.enum(["workers_comp", "occupational_accident"]), z.literal("")])
      .optional(),
  })
  .superRefine((values, ctx) => {
    // 49 CFR 370: a cargo claim's clock starts when the written claim arrived.
    if (isCargoClaimType(values.claim_type) && !values.received_at) {
      ctx.addIssue({
        code: "custom",
        path: ["received_at"],
        message: "Enter the date the written claim arrived",
      });
    }
    if (values.entered_late && !values.start_stage_key) {
      ctx.addIssue({ code: "custom", path: ["start_stage_key"], message: "Pick the stage" });
    }
  });

export type ClaimCreateFormValues = z.infer<typeof claimCreateFormSchema>;

/** Whether a `claim_type` is a cargo claim — the one with the 49 CFR 370 clock. */
export const isCargoClaimType = (claimType: string | null | undefined): boolean =>
  claimType?.trim().toLowerCase() === "cargo";

/** Whether a `claim_type` is a driver injury — the one with the injury questions. */
export const isDriverInjuryClaimType = (claimType: string | null | undefined): boolean =>
  claimType === "driver_injury";

/** `file_ref` → which key of `ClaimCreate` it fills. */
export const CLAIM_FILE_REF = {
  crash: (uuid: string) => `crash:${uuid}`,
  file: (uuid: string) => `file:${uuid}`,
} as const;

export const parseClaimFileRef = (
  ref: string | null | undefined,
): { crash_uuid: string } | { incident_file_uuid: string } | null => {
  const match = /^(crash|file):(.+)$/.exec(ref ?? "");
  if (!match?.[2]) return null;
  return match[1] === "crash" ? { crash_uuid: match[2] } : { incident_file_uuid: match[2] };
};
