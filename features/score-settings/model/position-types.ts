import type { PositionType } from "@/shared/api/generated/models";

/**
 * The position types the hiring and safety scores are kept for
 * (`/scores/settings` `position_types`). Same labels as the Hiring pipeline page.
 */
export type ScorePositionType = PositionType;

export const DEFAULT_POSITION_TYPE: ScorePositionType = "company_driver";

export const POSITION_TYPE_OPTIONS: readonly { value: ScorePositionType; label: string }[] = [
  { value: "company_driver", label: "Company driver" },
  { value: "owner_operator", label: "Owner-operator" },
  { value: "lease_operator", label: "Lease operator" },
];
