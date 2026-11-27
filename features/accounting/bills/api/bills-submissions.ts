/**
 * Thin wrapper around the orval-generated accounting submissions endpoints,
 * scoped to the bill side (`source_type: "bill"`, `recipient_type: "vendor"`).
 * The endpoints themselves are generic across every submission source — this
 * mirrors `features/accounting/ap/api/ap-submissions.ts`, which is the same
 * client on the driver-payroll-line side. No UI, no toasts — hooks own
 * cache + feedback.
 */
import {
  accountingSubmissionsLookup,
  accountingSubmissionsResend,
  accountingSubmissionsSend,
} from "@/shared/api/generated/accounting-—-submissions/accounting-—-submissions";
import type {
  AccountingSubmissionsLookupParams,
  SubmissionResendRequest,
  SubmissionSendRequest,
} from "@/shared/api/generated/models";

export const billSubmissionsApi = {
  /** The single submission for a (bill, vendor) pair — 404 if never sent. */
  lookup: (params: AccountingSubmissionsLookupParams) => accountingSubmissionsLookup(params),
  /** Create-or-get a submission for (bill, vendor) and queue deliveries. */
  send: (data: SubmissionSendRequest) => accountingSubmissionsSend(data),
  /** Queue another delivery attempt on an existing submission. */
  resend: (submissionUuid: string, data: SubmissionResendRequest) =>
    accountingSubmissionsResend(submissionUuid, data),
};
