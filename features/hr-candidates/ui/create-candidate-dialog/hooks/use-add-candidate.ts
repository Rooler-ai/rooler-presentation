"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrCandidatesApi } from "../../../api/requests";
import { hrCandidatesKeys } from "../../../api/query-keys";

/**
 * Add candidate's consent wording (with the carrier's name) and its version,
 * and the position list — of the target company; off until one is chosen.
 */
export function useIntakeFormQuery(companyUuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: hrCandidatesKeys.intakeForm(scopeKey, companyUuid ?? ""),
    queryFn: () => hrCandidatesApi.intakeForm(companyUuid ?? ""),
    enabled: Boolean(scopeKey) && Boolean(companyUuid),
    staleTime: 60_000,
  });
}

/**
 * Add candidate › "Duplicates, checked as you type": every candidate in the
 * organization matching this phone or email, archived and hired ones too.
 * Asked in the target company (the route needs one); off until a company is
 * chosen and one of them has something to check.
 */
export function useCandidateMatchQuery(companyUuid: string | null, phone: string, email: string) {
  const scopeKey = useScopeKey();
  const enabled =
    Boolean(scopeKey) && Boolean(companyUuid) && (phone.length > 3 || email.includes("@"));
  return useQuery({
    queryKey: hrCandidatesKeys.match(scopeKey, companyUuid ?? "", phone, email),
    queryFn: () =>
      hrCandidatesApi.match(
        { phone: phone || undefined, email: email || undefined },
        companyUuid ?? "",
      ),
    enabled,
    staleTime: 10_000,
  });
}
