import type { QueryClient } from "@tanstack/react-query";

import type { CompanyFeaturesRead, FeatureKey, PlanKey } from "@/shared/api/generated/models";
import type { MeOrgContextResponse, UserCompany } from "@/shared/api/types";
import { AUTH_ME_QUERY_KEY } from "@/shared/auth/auth-query-key";

/** A further accessible company of the mock organization, with its own block. */
export interface MockFeatureCompany {
  uuid: string;
  name?: string;
  features?: CompanyFeaturesRead;
}

export interface MockFeatureAccessOptions {
  /** The first (and by default only) accessible company; its block is built from the fields below. */
  companyId?: string;
  /** The organization's plan — billing is per organization, so it is top-level. */
  plan?: PlanKey | null;
  enabled?: FeatureKey[];
  locked?: { key: FeatureKey; required_plan?: PlanKey | null }[];
  limits?: CompanyFeaturesRead["limits"];
  userFeatures?: FeatureKey[];
  /** Permissions of the seeded (organization-wide) role — e.g. `billing:update` to test the Upgrade button. */
  permissions?: string[];
  /** More companies after the first — for the multi-company fold and the per-company cache patch. */
  companies?: MockFeatureCompany[];
}

export const MOCK_FEATURE_COMPANY_ID = "00000000-0000-4000-8000-000000000001";
export const MOCK_FEATURE_ORG_ID = "00000000-0000-4000-8000-0000000000aa";

const mockCompany = (
  { uuid, name = `Mock company ${uuid.slice(-4)}`, features }: MockFeatureCompany,
  index: number,
): UserCompany => ({
  uuid,
  name,
  slug: `mock-company-${index + 1}`,
  features,
});

/**
 * Seeds the auth/me cache with one organization context: the first company
 * carrying the given feature block, further `companies` with theirs, the
 * plan and user features top-level — so tests exercise `useFeatureAccess` /
 * `<FeatureGate>` / `hasFeature` against a real cache instead of hand-built
 * payloads (ADR 0005 §10). Returns the payload it wrote.
 */
export const mockFeatureAccess = (
  queryClient: QueryClient,
  {
    companyId = MOCK_FEATURE_COMPANY_ID,
    plan = null,
    enabled = [],
    locked = [],
    limits = {},
    userFeatures = [],
    permissions = [],
    companies = [],
  }: MockFeatureAccessOptions = {},
): MeOrgContextResponse => {
  const payload: MeOrgContextResponse = {
    user: {
      uuid: "00000000-0000-4000-8000-0000000000ee",
      first_name: "Mock",
      last_name: "User",
      email: "mock@example.test",
    },
    organization: { uuid: MOCK_FEATURE_ORG_ID, name: "Mock organization", slug: "mock-org" },
    role: {
      uuid: "00000000-0000-4000-8000-0000000000cc",
      name: "Admin",
      slug: "admin",
      is_system: true,
    },
    permissions,
    companies: [
      { uuid: companyId, name: "Mock company", features: { enabled, locked, limits } },
      ...companies,
    ].map(mockCompany),
    plan,
    user_features: userFeatures,
  };
  queryClient.setQueryData(AUTH_ME_QUERY_KEY, payload);
  return payload;
};
