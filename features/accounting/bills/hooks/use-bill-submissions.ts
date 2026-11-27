"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import { useScopeKey } from "@/shared/tenancy";
import {
  SubmissionRecipientType,
  SubmissionSourceType,
  type SubmissionRead,
  type SubmissionResendRequest,
  type SubmissionSendRequest,
} from "@/shared/api/generated/models";

import { billSubmissionsApi } from "../api/bills-submissions";
import { billSubmissionsKeys } from "../api/query-keys";

export interface BillSubmissionLookupParams {
  billUuid: string;
  vendorUuid: string;
}

/**
 * The single submission for this bill → vendor pair —
 * `GET /accounting/submissions/lookup`. A 404 means "never sent" (not an
 * error): resolves to `null` so the UI shows Send rather than Resend.
 */
export function useBillSubmissionLookupQuery({ billUuid, vendorUuid }: BillSubmissionLookupParams) {
  const scopeKey = useScopeKey();

  const query = useQuery<SubmissionRead | null>({
    queryKey: billSubmissionsKeys.lookup(scopeKey, billUuid, vendorUuid),
    queryFn: async () => {
      try {
        return await billSubmissionsApi.lookup({
          source_type: SubmissionSourceType.bill,
          source_uuid: billUuid,
          recipient_type: SubmissionRecipientType.vendor,
          recipient_uuid: vendorUuid,
        });
      } catch (error) {
        if (axios.isAxiosError(error) && error.response?.status === 404) return null;
        throw error;
      }
    },
    enabled: Boolean(scopeKey) && Boolean(billUuid) && Boolean(vendorUuid),
  });

  return { ...query, submission: query.data ?? null };
}

/** Send — create-or-get a submission for (bill, vendor) and queue deliveries. */
export function useSendBillSubmissionMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (data: SubmissionSendRequest) => billSubmissionsApi.send(data),
    onSuccess: (_r, variables) => {
      void queryClient.invalidateQueries({
        queryKey: billSubmissionsKeys.lookup(
          scopeKey,
          variables.source_uuid,
          variables.recipient_uuid,
        ),
      });
    },
  });
}

/** Resend — queue another delivery attempt on an existing submission. */
export function useResendBillSubmissionMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({
      submissionUuid,
      data,
    }: {
      submissionUuid: string;
      data: SubmissionResendRequest;
      billUuid: string;
      vendorUuid: string;
    }) => billSubmissionsApi.resend(submissionUuid, data),
    onSuccess: (_r, variables) => {
      void queryClient.invalidateQueries({
        queryKey: billSubmissionsKeys.lookup(scopeKey, variables.billUuid, variables.vendorUuid),
      });
    },
  });
}
