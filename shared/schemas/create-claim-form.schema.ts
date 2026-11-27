import { z } from "zod";

import { ClaimCreateClaimType } from "@/shared/api/generated/models";

/** The kinds `POST /claims` takes (BAC-563): each picks the claim's stages. */
const CLAIM_KINDS: readonly string[] = Object.values(ClaimCreateClaimType);

/** Selected entity uuid, or `null` when nothing is picked. */
const entityRef = z
  .union([z.guid(), z.literal("")])
  .nullable()
  .optional();

/**
 * Create-claim form — `ClaimCreate` as the backend takes it since BAC-563 part
 * 1 (its handoff 27), less `task_lines`, which are raised on the claim's page
 * once it exists.
 *
 * Required: the kind and the incident date (a cargo claim also needs when the
 * written claim arrived — the feature's schema checks that). The claim number
 * is assigned (CLM-YYYY-NNNN); `external_number` is the customer's own
 * reference. There is no status (a claim starts open) and no stage (it starts
 * at its kind's first stage), and no agent, adjuster, carrier, owed-to or fee:
 * the backend refuses them on create with a value (422) — the people are
 * added on the claim's page as parties. The rest is optional, so a claim can
 * be opened from a phone call and filled in later.
 */
export const createClaimFormSchema = z.object({
  external_number: z.string().trim().optional(),
  incident_date: z.string().trim().min(1, "Incident date is required"),
  claim_type: z.string().refine((value) => CLAIM_KINDS.includes(value), "Pick the claim kind"),
  next_action_date: z.string().optional(),

  // Drivers & equipment — a claim seats two drivers, like an inspection.
  first_driver_uuid: entityRef,
  second_driver_uuid: entityRef,
  truck_uuid: entityRef,
  trailer_uuid: entityRef,

  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
  full_address: z.string().optional(),
});

export type CreateClaimFormValues = z.infer<typeof createClaimFormSchema>;

/**
 * Auto-create form — the AI extraction tab. The document carries the claim
 * header: the backend reads the claim number, incident date, type, address and
 * amount off it.
 *
 * The driver is required here even though the endpoint accepts a claim without
 * one — a document rarely names the driver, and a claim nobody is on is a claim
 * nobody works. Truck and trailer stay optional: those the extraction can
 * resolve from a VIN or unit number, so the pickers only override what it read.
 */
export const autoCreateClaimFormSchema = z.object({
  files: z.array(z.any()).min(1, "Attach at least one document"),
  first_driver_uuid: z.string().min(1, "Select a driver").guid("Select a driver"),
  truck_uuid: entityRef,
  trailer_uuid: entityRef,
});

export type AutoCreateClaimFormValues = z.infer<typeof autoCreateClaimFormSchema>;
