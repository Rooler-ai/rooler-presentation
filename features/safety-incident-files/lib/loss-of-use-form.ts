import { z } from "zod";

import { isValidDays, parseRate } from "@/entities/safety/lib/loss-of-use";
import type {
  AppSafetyIncidentFilesSchemasIncidentFilesCheckRead as CheckRead,
  ClaimDetailRead,
  MatterRead,
  RecoveryItemCreate,
} from "@/shared/api/generated/models";

/**
 * The incident file's "Add loss of use" form (handoff 34 §12): prefilled from
 * the file's `loss_of_use` check line (the unit, the days out of service and
 * the dates), never with a made-up number of days.
 */

export type LossOfUseUnitKind = "truck" | "trailer";

/** What the file already knows about the downtime of this matter's unit. */
export interface LossOfUsePrefill {
  unitKind: LossOfUseUnitKind | null;
  /** Sent back as `truck_uuid` / `trailer_uuid`; null → the form shows a unit picker. */
  unitUuid: string | null;
  /** "Trailer 5307". */
  unitLabel: string | null;
  startsOn: string;
  endsOn: string;
  /** "" when the line has no days (under one day, or no repair record). */
  days: string;
}

/** The file's `loss_of_use` line about this matter's claim — matched by `claim_uuid`. */
export { lossOfUseCheckFor } from "@/entities/safety/lib/loss-of-use";

const isoDay = (value: string | null | undefined): string => (value ?? "").slice(0, 10);

const unitKindOf = (value: string | null | undefined): LossOfUseUnitKind | null =>
  value === "truck" || value === "trailer" ? value : null;

/** The form's starting values from the check line (all empty without one). */
export const lossOfUsePrefill = (check: CheckRead | null): LossOfUsePrefill => ({
  unitKind: unitKindOf(check?.unit_kind),
  unitUuid: check?.unit_uuid || null,
  unitLabel: check?.unit_label || null,
  startsOn: isoDay(check?.starts_on),
  endsOn: isoDay(check?.ends_on),
  days: check?.days != null && check.days > 0 ? String(check.days) : "",
});

const NOT_PHYSICAL_DAMAGE = /injury|cargo|liability/i;

/**
 * What the matter's loss-of-use box shows: the items once the claim has any;
 * else "isn't in the demand yet" + Add, only on a physical damage claim the
 * carrier is recovering (handoff 33: the backend's hint and check exist only
 * there); else nothing — never on a driver injury, cargo or liability claim.
 */
export const lossOfUseBoxMode = (
  matter: Pick<MatterRead, "direction">,
  claim: Pick<ClaimDetailRead, "claim_type">,
  itemCount: number,
): "items" | "missing" | null => {
  if (itemCount > 0) return "items";
  if (matter.direction !== "Recovery") return null;
  if (claim.claim_type && NOT_PHYSICAL_DAMAGE.test(claim.claim_type)) return null;
  return "missing";
};

/** The form; days may stay empty (the backend counts them from the dates or the repairs). */
export const lossOfUseFormSchema = z
  .object({
    unitKind: z.enum(["truck", "trailer"]),
    unitUuid: z.string(),
    startsOn: z.string(),
    endsOn: z.string(),
    days: z.string().refine((v) => v.trim() === "" || isValidDays(v), {
      message: "Enter the days out of service, 1 to 60.",
    }),
    rate: z.string().refine((v) => parseRate(v) > 0, "Enter a daily rate above $0."),
  })
  .refine((v) => !v.startsOn || !v.endsOn || v.endsOn > v.startsOn, {
    path: ["endsOn"],
    message: "The day it was back must be after the first day.",
  });
export type LossOfUseFormValues = z.infer<typeof lossOfUseFormSchema>;

/** The form's default values from the prefill. */
export const lossOfUseFormDefaults = (prefill: LossOfUsePrefill): LossOfUseFormValues => ({
  unitKind: prefill.unitKind ?? "truck",
  unitUuid: prefill.unitUuid ?? "",
  startsOn: prefill.startsOn,
  endsOn: prefill.endsOn,
  days: prefill.days,
  rate: "",
});

/**
 * `POST …/recovery-items` with `kind = loss_of_use`; empty fields are left out.
 * The backend counts the span from `ends_on` whenever it is sent and reads
 * `days` only without it, so typed days go out WITHOUT `ends_on` — otherwise
 * the amount added would differ from the form's "days × rate" preview.
 */
export const lossOfUseBody = (values: LossOfUseFormValues): RecoveryItemCreate => {
  const body: RecoveryItemCreate = {
    kind: "loss_of_use",
    rate_per_day: String(parseRate(values.rate)),
  };
  const days = values.days.trim();
  if (days) body.days = Number(days);
  if (values.unitUuid) {
    if (values.unitKind === "trailer") body.trailer_uuid = values.unitUuid;
    else body.truck_uuid = values.unitUuid;
  }
  if (values.startsOn) body.starts_on = values.startsOn;
  if (values.endsOn && !days) body.ends_on = values.endsOn;
  return body;
};

/**
 * Which field a 422's sentence belongs to: "Choose the truck or trailer." →
 * the unit picker, "Enter the first day it couldn't work." → the first day;
 * anything else stays a form-level message.
 */
export const lossOfUseErrorField = (message: string): "unitUuid" | "startsOn" | null => {
  if (/truck or trailer/i.test(message)) return "unitUuid";
  if (/first day/i.test(message)) return "startsOn";
  return null;
};
