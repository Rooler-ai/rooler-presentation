"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  hrHiringPeopleGetPerson,
  hrHiringPeopleMergePerson,
} from "@/shared/api/generated/hr-hiring-people/hr-hiring-people";
import type { PersonCaseRead } from "@/shared/api/generated/models";

import { hrCandidatesKeys } from "../api/query-keys";

/**
 * "Merge" on a "Duplicate Records Found" row (`POST /hr/hiring/persons/{uuid}/merge`).
 * The server picks which record survives (the one with the submitted
 * application) and archives the other person's open case as a duplicate; the
 * result names the surviving case, which may not be this one. Undo stays
 * possible for 24 hours (`POST /person-merges/{uuid}/undo`).
 */
export function useMergeDuplicateMutation(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      personUuid,
      duplicatePersonUuid,
    }: {
      personUuid: string;
      duplicatePersonUuid: string;
    }) => hrHiringPeopleMergePerson(personUuid, { merge_person_uuid: duplicatePersonUuid }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: hrCandidatesKeys.hiringCase(scopeKey, candidateUuid),
        }),
        queryClient.invalidateQueries({
          queryKey: hrCandidatesKeys.detail(scopeKey, candidateUuid),
        }),
      ]),
  });
}

/**
 * Closed = hired or archived. A person's case carries no `archived_at`, only
 * `archived_reason`, and an archived case keeps its stage.
 */
const isClosedCase = (c: PersonCaseRead) => c.stage === "hired" || c.archived_reason != null;

/** The case "View" should open: the person's open case, else their newest one. */
const caseToOpen = (cases: PersonCaseRead[]) =>
  cases.find((c) => !isClosedCase(c)) ??
  [...cases].sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""))[0];

/**
 * A duplicate row names a person, not a case, so "View" reads the person
 * (`GET /hr/hiring/persons/{uuid}`, its `cases`) to find the record to open.
 * Resolves `null` when the person has no case. Throws what the read threw.
 */
export async function findDuplicateCaseUuid(personUuid: string): Promise<string | null> {
  const person = await hrHiringPeopleGetPerson(personUuid);
  return caseToOpen(person.cases ?? [])?.uuid ?? null;
}
