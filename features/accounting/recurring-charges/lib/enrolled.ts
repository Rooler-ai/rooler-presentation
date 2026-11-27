import type { RecurringChargeEnrolled } from "@/shared/api/generated/models";
import { getApiErrorCode, getApiErrorDetail } from "@/shared/lib/errors";

import type { RecurringChargeTargetKind } from "../model/recurring-charge";

/** Under a driver, truck or trailer the create form may not pick for this type. */
export const ALREADY_ON_CHARGE_HINT = "Already on this charge";

const ENROLLED_FIELD = {
  driver: "driver_uuids",
  truck: "truck_uuids",
  trailer: "trailer_uuids",
} as const satisfies Record<RecurringChargeTargetKind, keyof RecurringChargeEnrolled>;

/**
 * The uuids of one target kind that already hold an active charge of the
 * type (`GET …/recurring-charges/enrolled`). A driver, truck or trailer holds
 * one active charge of a type: a create naming any of them makes nothing and
 * answers 409 `already_enrolled`.
 */
export const enrolledUuidsOf = (
  enrolled: RecurringChargeEnrolled | undefined,
  kind: RecurringChargeTargetKind,
): string[] => enrolled?.[ENROLLED_FIELD[kind]] ?? [];

/** A selection split into who can still be charged and who is on the charge already. */
export const splitEnrolled = (
  selected: readonly string[],
  enrolledUuids: readonly string[],
): { free: string[]; taken: string[] } => {
  const taken = new Set(enrolledUuids);
  return {
    free: selected.filter((uuid) => !taken.has(uuid)),
    taken: selected.filter((uuid) => taken.has(uuid)),
  };
};

export type AlreadyEnrolledRecord = {
  type: RecurringChargeTargetKind;
  uuid: string;
  /** The person's name or the unit's number, as the backend's message spells it. */
  label: string;
};

const isTargetKind = (value: unknown): value is RecurringChargeTargetKind =>
  value === "driver" || value === "truck" || value === "trailer";

/**
 * The records a 409 `already_enrolled` names — it still happens when two people
 * create the same charge at once, after the pre-check let both through. `null`
 * for any other error. The sentence itself is `detail.message`, shown as it is.
 */
export const alreadyEnrolledRecords = (error: unknown): AlreadyEnrolledRecord[] | null => {
  if (getApiErrorCode(error) !== "already_enrolled") return null;
  const records = getApiErrorDetail(error)?.records;
  if (!Array.isArray(records)) return [];
  return records.flatMap((record): AlreadyEnrolledRecord[] => {
    if (typeof record !== "object" || record === null) return [];
    const { type, uuid, label } = record as Record<string, unknown>;
    if (!isTargetKind(type) || typeof uuid !== "string" || !uuid) return [];
    return [{ type, uuid, label: typeof label === "string" && label ? label : "Unknown" }];
  });
};
