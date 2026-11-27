import type { CompanyFeaturesRead, FeatureKey, PlanKey } from "@/shared/api/generated/models";
import type { MeOrgContextResponse } from "@/shared/api/types";
import type { CompanySelection } from "@/shared/tenancy";
import { DRIVER_ROLE } from "./driver-role";

/**
 * Readers of the auth-me cache (`GET /auth/me/context`, held as-is). The
 * context is organization-wide: one role and one permission set for every
 * company, so RBAC needs no company argument; only feature access is resolved
 * per company, over the URL's selection.
 */

export interface ResolvedAuthMeRbac {
  /** The organization role's slug; `undefined` while the cache is empty (or the role has none). */
  role: string | undefined;
  permissions: string[] | undefined;
}

/** Org-wide role + permissions — the same for every company of the organization. */
export const resolveAuthMeRbac = (
  payload: MeOrgContextResponse | null | undefined,
): ResolvedAuthMeRbac => ({
  role: payload?.role?.slug ?? undefined,
  permissions: payload?.permissions,
});

/**
 * What the feature-access slice reads (ADR 0005): the organization's plan,
 * one `features` block per selected company (the slice folds them), and the
 * person's own features. `undefined` means the cache has not resolved yet —
 * the slice reports `loading`, never "off".
 */
export interface ResolvedAuthMeFeatures {
  blocks: CompanyFeaturesRead[] | undefined;
  plan: PlanKey | null | undefined;
  userFeatures: FeatureKey[] | undefined;
}

// A company from an older backend has no `features`: treat it as an empty
// block (everything hidden), not as "still loading".
const EMPTY_FEATURES: CompanyFeaturesRead = { enabled: [], locked: [], limits: {} };
const EMPTY_USER_FEATURES: FeatureKey[] = [];

const selectRows = (payload: MeOrgContextResponse, ids: readonly string[]) => {
  const wanted = new Set(ids.map((id) => id.toLowerCase()));
  return payload.companies.filter((c) => wanted.has(c.uuid.toLowerCase()));
};

/**
 * The feature blocks of the selection: every accessible company for `all`
 * (and for `null`, when the page has no selection), the matching rows for a
 * list. Both sides are compared lower-cased, like `shared/tenancy` sanitizes
 * them — a hand-built selection may carry an upper-cased uuid.
 */
export const resolveAuthMeFeatures = (
  payload: MeOrgContextResponse | null | undefined,
  selection: CompanySelection | null,
): ResolvedAuthMeFeatures => {
  if (!payload) {
    return { blocks: undefined, plan: undefined, userFeatures: undefined };
  }
  const rows =
    !selection || selection.kind === "all" ? payload.companies : selectRows(payload, selection.ids);
  return {
    blocks: rows.map((c) => c.features ?? EMPTY_FEATURES),
    plan: payload.plan ?? null,
    userFeatures: payload.user_features ?? EMPTY_USER_FEATURES,
  };
};

/**
 * The web's driver signal: the ORGANIZATION role (one role per org). The
 * context carries no Driver-row flag — the backend checks that for `/mobile/*`
 * only — and the dashboard bounce is a UX rule (permissions still gate every
 * page), so the role slug is sufficient and the only signal available.
 */
export const isDriverContext = (payload: MeOrgContextResponse | null | undefined): boolean =>
  payload?.role?.slug === DRIVER_ROLE;
