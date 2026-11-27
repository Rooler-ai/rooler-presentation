"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrOffboardingTemplatesApi } from "../api/requests";
import { hrOffboardingTemplatesKeys } from "../api/query-keys";
import type { HrOffboardingTemplatesListOffboardingTemplatesRouteParams } from "../model/types";

export function useOffboardingTemplatesQuery(
  params: HrOffboardingTemplatesListOffboardingTemplatesRouteParams = {},
) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: hrOffboardingTemplatesKeys.list(scopeKey, params),
    queryFn: () => hrOffboardingTemplatesApi.list(params),
    enabled: Boolean(scopeKey),
  });
}
