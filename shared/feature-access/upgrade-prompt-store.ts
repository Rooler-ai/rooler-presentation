import { create } from "zustand";

import { PlanKey, type FeatureKey } from "@/shared/api/generated/models";
import type { PlanGateError } from "@/shared/lib/errors";

/**
 * What an upgrade prompt says. Either a plan lock (a feature the company's
 * plan does not include) or a plan limit the company has reached — the two
 * `402` shapes of ADR 0005 §8, and the `locked` outcome of a feature gate.
 */
export type UpgradeReason =
  | { kind: "plan_required"; feature?: FeatureKey | string | null; requiredPlan: PlanKey | null }
  | { kind: "limit_reached"; limit: string; max: number | null };

interface UpgradePromptState {
  /** The reason the dialog is open for; `null` = closed. */
  reason: UpgradeReason | null;
  open: (reason: UpgradeReason) => void;
  close: () => void;
}

/**
 * The one upgrade dialog of the app (`<UpgradePromptDialog>` in the root
 * layout). A store rather than context so the axios `402` mapping — which has
 * no React tree — can open it: `openUpgradePrompt(reason)`.
 */
export const useUpgradePromptStore = create<UpgradePromptState>((set) => ({
  reason: null,
  open: (reason) => set({ reason }),
  close: () => set({ reason: null }),
}));

export const openUpgradePrompt = (reason: UpgradeReason): void =>
  useUpgradePromptStore.getState().open(reason);

/** A plan key this bundle knows, or `null` — an unknown plan still opens the prompt, without naming it. */
export const toPlanKey = (value: string | null | undefined): PlanKey | null =>
  value && (Object.values(PlanKey) as string[]).includes(value) ? (value as PlanKey) : null;

/** The `402` of ADR 0005 §8 as an upgrade reason. */
export const upgradeReasonOf = (gate: PlanGateError): UpgradeReason =>
  gate.code === "limit_reached"
    ? { kind: "limit_reached", limit: gate.limit, max: gate.max }
    : { kind: "plan_required", feature: gate.feature, requiredPlan: toPlanKey(gate.requiredPlan) };
