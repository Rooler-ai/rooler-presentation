"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  hrHiringPublicAddPevStatement,
  hrHiringPublicOpenPevAnswers,
} from "@/shared/api/generated/hr-hiring-public/hr-hiring-public";
import { showApiErrorToast } from "@/shared/ui";

import type { PevReview, PevStatementKind } from "../model/pev-review";

/** Under `["hiring-public"]`, so the slice's `hiringPublicKeys.all` still covers it. */
export const pevReviewKey = (token: string) => ["hiring-public", "pev-review", token] as const;

/**
 * What previous employers answered, behind the driver's `pev_review` link.
 * Unauthenticated; 404 is an unknown link, 410 an expired or replaced one.
 */
export function usePevReviewQuery(token: string) {
  return useQuery({
    queryKey: pevReviewKey(token),
    // The generated model types accidents and statements as open dicts; the
    // backend's shapes are in model/pev-review.
    queryFn: async () => (await hrHiringPublicOpenPevAnswers(token)) as unknown as PevReview,
    enabled: Boolean(token),
    // Every GET records an open on the link — refetch only after a send.
    staleTime: Infinity,
  });
}

export type PevStatementInput = {
  kind: PevStatementKind;
  body: string;
  /** Absent = about previous employers' answers in general. */
  pevRequestUuid?: string;
  file?: File;
};

/** Ask for a correction or add a statement (multipart). The safety team gets a task to review it. */
export function useAddPevStatementMutation(token: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ["hiring-public", "pev-review", "statement"],
    mutationFn: ({ kind, body, pevRequestUuid, file }: PevStatementInput) =>
      // Empty keys stay out of the form (customFormData skips undefined): the
      // backend reads `pev_request_uuid` as an optional UUID.
      hrHiringPublicAddPevStatement(token, {
        kind,
        body,
        pev_request_uuid: pevRequestUuid || undefined,
        file: file ?? undefined,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: pevReviewKey(token) }),
    onError: (error) => showApiErrorToast(error, "Could not send your statement."),
  });
}
