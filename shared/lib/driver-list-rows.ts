import type { DriverRead, OnboardingRosterRow } from "@/shared/api/generated/models";

/**
 * `GET /drivers` items are `DriverRead | OnboardingRosterRow` since the Drivers
 * list (Part 2 §30) can mix in onboarding hiring cases. Those rows appear only with
 * `include=qualification` and a `group`, so callers that send neither get drivers
 * alone — this guard narrows the type and drops anything else.
 */
export const isDriverRow = (row: DriverRead | OnboardingRosterRow): row is DriverRead =>
  row.row_kind !== "hiring_case";
