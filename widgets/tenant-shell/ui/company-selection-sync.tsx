"use client";

import type { MeOrgContextResponse } from "@/shared/api/generated/models";
import { useAuthMeCache } from "@/shared/auth/auth-me-cache";
import { accessibleCompaniesFromMe, useCompanySelectionSync } from "@/shared/tenancy";

/**
 * Mounted once in the tenant shell: keeps `?company=` canonical and
 * accessible and remembers it in the last-company cookie. The accessible
 * companies come from the auth-me cache (seeded by the `[org]` layout), read
 * through the cache listener so this never owns the auth-me query's options.
 */
export function CompanySelectionSync() {
  const me = useAuthMeCache<Pick<MeOrgContextResponse, "companies">>();
  useCompanySelectionSync(accessibleCompaniesFromMe(me));
  return null;
}
