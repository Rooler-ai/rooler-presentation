"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  hrHiringApplicationEditApplicationSection,
  hrHiringApplicationGetApplicationForm,
} from "@/shared/api/generated/hr-hiring-application/hr-hiring-application";
import type { ApplicationSectionEdit, ApplicationTabRead } from "@/shared/api/generated/models";

import { hrCandidatesKeys } from "../api/query-keys";
import type {
  ApplicationAnswers,
  ApplicationEditSection,
  ApplicationFormDefinition,
} from "../lib/application-edit";

/**
 * The 16-page application definition with the recruiter-side fields
 * (`GET /hr/hiring-cases/{uuid}/application/form`) — what the edit dialog draws a
 * section from. The same for every case (the carrier name is a fixed "the
 * carrier" here), so it is cached company-wide and never goes stale in a session.
 * The generated client types it `unknown`; its shape is `ApplicationFormDefinition`.
 */
export function useApplicationFormDefinition(caseUuid: string, enabled: boolean) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: hrCandidatesKeys.sub(scopeKey, "application-form"),
    queryFn: async () =>
      (await hrHiringApplicationGetApplicationForm(caseUuid)) as ApplicationFormDefinition,
    enabled: enabled && Boolean(scopeKey) && Boolean(caseUuid),
    staleTime: Infinity,
  });
}

export interface EditApplicationSectionVariables {
  section: ApplicationEditSection;
  values: ApplicationAnswers;
  reason: string;
}

/**
 * A staff edit of one section (`PATCH /hr/hiring-cases/{uuid}/application`): the
 * server saves a new signed version marked as a staff edit (the driver's own
 * signed version stays the legal record) and answers with the tab, which goes
 * straight into the application cache. The edit can also change the person's
 * fields, the case's position type and — for `employment` — open PEV requests, so
 * the case, the candidate, the PEV tab and the Activity feed refetch. Errors are
 * the caller's to show (the dialog sets a 422's field errors inline).
 */
export function useEditApplicationSectionMutation(caseUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ section, values, reason }: EditApplicationSectionVariables) =>
      hrHiringApplicationEditApplicationSection(caseUuid, {
        section: section as ApplicationSectionEdit["section"],
        values,
        reason,
      }),
    onSuccess: (tab: ApplicationTabRead, { section }) => {
      queryClient.setQueryData(hrCandidatesKeys.application(scopeKey, caseUuid), tab);
      const refetch = [
        hrCandidatesKeys.hiringCase(scopeKey, caseUuid),
        hrCandidatesKeys.detail(scopeKey, caseUuid),
        hrCandidatesKeys.activity(scopeKey, caseUuid),
        // Every staff edit copies the version's identity and contact onto the person
        // (backend `_update_person`) — the Main info card reads it.
        hrCandidatesKeys.sub(scopeKey, "person"),
        // The version history (and its diffs) gain the new version. Not `setQueriesData`
        // on the application prefix — that would overwrite those caches with the tab.
        hrCandidatesKeys.sub(scopeKey, "application", caseUuid, "versions"),
        hrCandidatesKeys.sub(scopeKey, "application", caseUuid, "diff"),
        ...(section === "employment" ? [hrCandidatesKeys.pev(scopeKey, caseUuid)] : []),
      ];
      for (const queryKey of refetch) void queryClient.invalidateQueries({ queryKey });
    },
  });
}
