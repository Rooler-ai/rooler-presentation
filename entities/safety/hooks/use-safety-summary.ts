import { useQuery } from "@tanstack/react-query";

import { safetyGetSafetySummary } from "@/shared/api/generated/safety/safety";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { safetyKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

/**
 * `GET /safety/summary` — the Safety tab badges (handoff 00). Needs
 * `inspection:read`; without it the query never runs and `data` stays
 * undefined. `compliance_blocking` / `claims_open` are null when the caller
 * can't see them — hide those badges, never show 0. A 403 is final (4xx are
 * not retried) and toasts nothing: the tab row simply has no badges.
 */
export const useSafetySummary = () => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.INSPECTION_READ);

  return useQuery({
    queryKey: safetyKeys.summary(scopeKey),
    queryFn: () => safetyGetSafetySummary(),
    enabled: Boolean(scopeKey) && canRead,
  });
};
