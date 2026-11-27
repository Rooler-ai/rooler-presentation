/**
 * Thin wrapper around the orval-generated accounting submissions endpoints.
 * No UI, no toasts — hooks own cache + feedback.
 */
import {
  accountingSubmissionsDisputes,
  accountingSubmissionsLookup,
  accountingSubmissionsResend,
  accountingSubmissionsResolveDispute,
  accountingSubmissionsRetract,
  accountingSubmissionsSend,
} from "@/shared/api/generated/accounting-—-submissions/accounting-—-submissions";
import type {
  AccountingSubmissionsDisputesParams,
  AccountingSubmissionsLookupParams,
  SubmissionDisputeResolveRequest,
  SubmissionResendRequest,
  SubmissionSendRequest,
} from "@/shared/api/generated/models";

export const apSubmissionsApi = {
  /** The single submission for a (source, recipient) pair — 404 if never sent. */
  lookup: (params: AccountingSubmissionsLookupParams) => accountingSubmissionsLookup(params),
  /** Create-or-get a submission for (source, recipient) and queue deliveries. */
  send: (data: SubmissionSendRequest) => accountingSubmissionsSend(data),
  /** Queue another delivery attempt on an existing submission. */
  resend: (submissionUuid: string, data: SubmissionResendRequest) =>
    accountingSubmissionsResend(submissionUuid, data),
  /** Retract a submission — hides the driver's in-app copy. */
  retract: (submissionUuid: string) => accountingSubmissionsRetract(submissionUuid),
  /** Dispute ops queue (open by default). */
  disputes: (params: AccountingSubmissionsDisputesParams = {}) =>
    accountingSubmissionsDisputes(params),
  /** Resolve a submission's open dispute (submission stays disapproved). */
  resolveDispute: (submissionUuid: string, data: SubmissionDisputeResolveRequest) =>
    accountingSubmissionsResolveDispute(submissionUuid, data),
};
