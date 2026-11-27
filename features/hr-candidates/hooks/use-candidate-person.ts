"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  hrHiringPeopleGetPerson,
  hrHiringPeopleUpdatePerson,
} from "@/shared/api/generated/hr-hiring-people/hr-hiring-people";
import type { PersonRead, PersonUpdate } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { hrCandidatesKeys } from "../api/query-keys";

/**
 * The person behind the candidate's case (`GET /hr/hiring/persons/{uuid}` →
 * `PersonRead`) — the identity and contact the Main info card shows and edits.
 * The DOB is the year only without `person:read_pii`; the SSN is always masked
 * (the full one only through the audited reveal, never cached). Off without
 * `person:read` or a person uuid.
 */
export function useCandidatePersonQuery(personUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.PERSON_READ);

  return useQuery({
    queryKey: hrCandidatesKeys.person(scopeKey, personUuid ?? ""),
    queryFn: () => hrHiringPeopleGetPerson(personUuid as string),
    enabled: Boolean(scopeKey) && Boolean(personUuid) && canRead,
  });
}

/**
 * `PATCH /hr/hiring/persons/{uuid}`: the answer goes into the person cache; the
 * case (its name, email and phone come from the person), the candidate, the
 * application and the Activity feed refetch. Errors are the caller's to show.
 */
export function useUpdateCandidatePersonMutation(caseUuid: string, personUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: PersonUpdate) => hrHiringPeopleUpdatePerson(personUuid, body),
    onSuccess: (person: PersonRead) => {
      queryClient.setQueryData(hrCandidatesKeys.person(scopeKey, personUuid), person);
      const refetch = [
        hrCandidatesKeys.hiringCase(scopeKey, caseUuid),
        hrCandidatesKeys.detail(scopeKey, caseUuid),
        hrCandidatesKeys.application(scopeKey, caseUuid),
        hrCandidatesKeys.activity(scopeKey, caseUuid),
      ];
      for (const queryKey of refetch)
        void queryClient.invalidateQueries({ queryKey }).catch(logger.captureException);
    },
  });
}
