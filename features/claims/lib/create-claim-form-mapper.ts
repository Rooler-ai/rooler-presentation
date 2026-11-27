import type { ClaimantIn, ClaimCreate } from "@/shared/api/generated/models";

import {
  isCargoClaimType,
  isDriverInjuryClaimType,
  parseClaimFileRef,
  type ClaimCreateFormValues,
  type ClaimTypeValue,
} from "../model/claim-create-form";

/**
 * The incident's moment: the day alone when no time was given (so the claim
 * doesn't read a made-up "5:00 AM"), else the local day + time as an instant.
 */
export const incidentMoment = (date: string, time?: string | null): string => {
  if (!time) return date;
  const local = new Date(`${date}T${time}`);
  return Number.isNaN(local.getTime()) ? date : local.toISOString();
};

/** A picked contact wins; otherwise the typed name, company and phone or email, if any. */
const claimantOf = (v: ClaimCreateFormValues): ClaimantIn | null => {
  if (v.claimant_contact_uuid) return { contact_uuid: v.claimant_contact_uuid };
  const name = v.claimant_name?.trim();
  const organization = v.claimant_organization?.trim();
  const phoneOrEmail = v.claimant_phone_or_email?.trim();
  if (!name && !organization && !phoneOrEmail) return null;
  return {
    ...(name && { name }),
    ...(organization && { organization }),
    ...(phoneOrEmail && { phone_or_email: phoneOrEmail }),
  };
};

/**
 * Map validated form values to the backend `ClaimCreate` payload.
 *
 * Untouched optional fields are omitted rather than sent as `null`: on create
 * they carry no information, and an omitted key leaves the backend's own
 * default in charge (e.g. an injury's `employee` / `coverage` come from the
 * driver's contract). `next_action_date` is the exception — it is nulled
 * explicitly, mirroring the detail page's PATCH.
 *
 * Status and stage are never sent: a claim starts open at its kind's first
 * stage, or at `start_stage_key` when it was entered late.
 */
export function toCreatePayload(v: ClaimCreateFormValues): ClaimCreate {
  const isRecovery = v.direction === "recovery";
  const isInjury = isDriverInjuryClaimType(v.claim_type);
  const claimant = claimantOf(v);
  const file = parseClaimFileRef(v.file_ref);
  const amountClaimed = v.amount_claimed?.trim();
  const amountRecovering = v.amount_recovering?.trim();

  return {
    ...(v.external_number?.trim() && { external_number: v.external_number.trim() }),
    claim_type: v.claim_type as ClaimTypeValue,
    direction: v.direction,
    ...(v.title?.trim() && { title: v.title.trim() }),
    incident_date: incidentMoment(v.incident_date, v.incident_time),
    next_action_date: v.next_action_date || null,
    ...(v.entered_late && v.start_stage_key && { start_stage_key: v.start_stage_key }),

    ...(file ?? {}),
    ...(v.load_uuid && { load_uuid: v.load_uuid }),
    // Starts the cargo clock — only a cargo claim has one.
    ...(v.received_at && isCargoClaimType(v.claim_type) && { received_at: v.received_at }),

    ...(v.first_driver_uuid && { first_driver_uuid: v.first_driver_uuid }),
    ...(v.second_driver_uuid && { second_driver_uuid: v.second_driver_uuid }),
    ...(v.truck_uuid && { truck_uuid: v.truck_uuid }),
    ...(v.trailer_uuid && { trailer_uuid: v.trailer_uuid }),

    ...(claimant && { claimant }),

    // One amount: what we're recovering on a recovery claim, else what was claimed.
    ...(isRecovery
      ? amountRecovering && { amount_recovering: amountRecovering }
      : amountClaimed && { amount_claimed: amountClaimed }),

    ...(isInjury && {
      ...(v.injury_description?.trim() && { injury_description: v.injury_description.trim() }),
      ...(v.first_care?.trim() && { first_care: v.first_care.trim() }),
      hospitalized: v.hospitalized,
      ...(v.employment && { employee: v.employment === "employee" }),
      ...(v.coverage && { coverage: v.coverage }),
    }),

    ...(v.lat != null &&
      v.lng != null && {
        lat: v.lat,
        lng: v.lng,
        full_address: v.full_address || null,
      }),
  };
}
