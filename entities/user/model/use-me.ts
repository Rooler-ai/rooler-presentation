"use client";

import { useMemo } from "react";
import type { MeOrganization, PlanKey } from "@/shared/api/generated/models";
import type { User, UserCompany } from "@/shared/api/types";
import { resolveAuthMeRbac } from "@/shared/auth/me-context";
import { meSummaryToUser } from "../lib/map-user";
import { useAuthMeQuery } from "./use-auth";

export interface UseMeResult {
  user: User | null;
  /** The organization role's slug — what guards, `posthog.register({role})` and `useHasRole` compare. */
  role: string | null;
  /** The role's display name. */
  roleName: string | null;
  /** Organization-wide: the same for every company. */
  permissions: string[] | null;
  organization: MeOrganization | null;
  /** The organization's subscription tier (billing is per organization); `null` when it has none or is not loaded. */
  plan: PlanKey | null;
  /** Accessible companies — never the selection (that is `useCompanySelection` in `shared/tenancy`). */
  companies: UserCompany[];
  isLoading: boolean;
  isError: boolean;
  refetch: () => Promise<unknown>;
}

// One stable reference while the cache is empty, so `companies` in a deps array does not churn.
const NO_COMPANIES: UserCompany[] = [];

/**
 * User identity + the organization's RBAC. Nothing here depends on the
 * company in the URL any more: one role per organization.
 */
export const useMe = (): UseMeResult => {
  const { data, isLoading, isError, refetch } = useAuthMeQuery();

  const { role, permissions } = useMemo(() => resolveAuthMeRbac(data), [data]);

  const user = useMemo(() => (data?.user ? meSummaryToUser(data.user) : null), [data?.user]);

  return {
    user,
    role: role ?? null,
    roleName: data?.role?.name ?? null,
    permissions: permissions ?? null,
    organization: data?.organization ?? null,
    plan: data?.plan ?? null,
    companies: data?.companies ?? NO_COMPANIES,
    isLoading,
    isError,
    refetch,
  };
};
