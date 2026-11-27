/**
 * Feature access — flags and plan entitlements behind one backend contract
 * (ADR 0005). The ONLY place in the frontend that reads feature access.
 * Import from `@/shared/feature-access` only; deep imports forbidden.
 * Usage guide: ./README.md, docs/guides/feature-access.md.
 */
export type { FeatureKey, PlanKey } from "@/shared/api/generated/models";
export {
  foldSelectionFeatures,
  resolveFeatureAccess,
  resolveFeatureLimit,
  type FeatureAccess,
  type FeatureAccessSource,
  type FeatureAccessStatus,
} from "./resolve-feature-access";
export {
  useFeatureAccess,
  useFeatureAccessLookup,
  useFeature,
  useFeatureLimit,
  usePlan,
  featureAccessOf,
  hasFeature,
} from "./use-feature-access";
export { hasAnyFeature, filterByFeatures, type FeatureAccessLookup } from "./has-any-feature";
export {
  FeatureGate,
  RequireFeature,
  type FeatureGateProps,
  type RequireFeatureProps,
} from "./feature-gate";
export { UpgradePrompt, UpgradePromptDialog, PLAN_LABELS } from "./upgrade-prompt";
export {
  openUpgradePrompt,
  useUpgradePromptStore,
  toPlanKey,
  upgradeReasonOf,
  type UpgradeReason,
} from "./upgrade-prompt-store";
export { useFeatureAccessRealtime, applyFeaturesToAuthMeCache } from "./realtime";
export {
  mockFeatureAccess,
  MOCK_FEATURE_COMPANY_ID,
  MOCK_FEATURE_ORG_ID,
  type MockFeatureAccessOptions,
  type MockFeatureCompany,
} from "./mock-feature-access";
