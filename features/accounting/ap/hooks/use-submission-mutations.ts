"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type {
  SubmissionDisputeResolveRequest,
  SubmissionResendRequest,
  SubmissionSendRequest,
} from "@/shared/api/generated/models";

import { apSubmissionsApi } from "../api/ap-submissions";
import { apSubmissionsKeys } from "../api/query-keys";

/**
 * Send a submission — POST /accounting/submissions/send. Create-or-get a
 * submission for the given (source, recipient) and queue deliveries on the
 * chosen channel(s). Feedback (toasts) is owned by the caller's `mutate`
 * callbacks; on success we refresh the submission lookup so the settlement's
 * "Submissions" tab reflects the new delivery.
 */
export const useSendSubmissionMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: SubmissionSendRequest) => apSubmissionsApi.send(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: apSubmissionsKeys.root() });
    },
  });
};

/**
 * Resend an existing submission — POST /accounting/submissions/{uuid}/resend.
 * Queues another delivery attempt on the chosen channel(s). Refreshes the
 * lookup on success so the "Submissions" tab shows the new attempt.
 */
export const useResendSubmissionMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      submissionUuid,
      data,
    }: {
      submissionUuid: string;
      data: SubmissionResendRequest;
    }) => apSubmissionsApi.resend(submissionUuid, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: apSubmissionsKeys.root() });
    },
  });
};

/**
 * Retract a submission — DELETE /accounting/submissions/{uuid}. Hides the
 * driver's in-app copy (already-delivered email/telegram are not recalled).
 * Refreshes the lookup so the button flips back to Send.
 */
export const useRetractSubmissionMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (submissionUuid: string) => apSubmissionsApi.retract(submissionUuid),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: apSubmissionsKeys.root() });
    },
  });
};

/**
 * Resolve a submission's open dispute —
 * POST /accounting/submissions/{uuid}/dispute/resolve. The submission stays
 * disapproved (re-approval is a separate step). Refreshes the disputes queue.
 */
export const useResolveDisputeMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      submissionUuid,
      data,
    }: {
      submissionUuid: string;
      data: SubmissionDisputeResolveRequest;
    }) => apSubmissionsApi.resolveDispute(submissionUuid, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: apSubmissionsKeys.root() });
    },
  });
};
