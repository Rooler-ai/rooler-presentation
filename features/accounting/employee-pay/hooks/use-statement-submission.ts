"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { employeePayKeys } from "@/entities/employee";
import { accountingEmployeePayRunsSendEmployeePayRunStatements } from "@/shared/api/generated/accounting-employee-pay-runs/accounting-employee-pay-runs";
import {
  accountingSubmissionsBySource,
  accountingSubmissionsResend,
  accountingSubmissionsSend,
} from "@/shared/api/generated/accounting-—-submissions/accounting-—-submissions";
import {
  SubmissionRecipientType,
  SubmissionSourceType,
  type EmployeePayRunSendChannelsItem,
  type SubmissionChannel,
  type SubmissionSummary,
} from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";

/** An employee's statement as the thing sent, and the employee (a user) it goes to. */
export interface StatementSubmissionRef {
  statementUuid: string;
  employeeUuid: string;
}

/**
 * Whether the statement already went to its employee — its submissions,
 * `GET /accounting/submissions/by-source` (the backend's word for this source:
 * `/lookup` is the drivers' route). A statement goes to its own employee only,
 * so the employee's submission is the one; `null` = never sent, and the header
 * says "Send to employee".
 */
export const useStatementSubmissionQuery = (
  ref: StatementSubmissionRef,
  { enabled = true }: { enabled?: boolean } = {},
) => {
  const scopeKey = useScopeKey();
  return useQuery<SubmissionSummary | null>({
    queryKey: employeePayKeys.submission(scopeKey, ref.statementUuid, ref.employeeUuid),
    queryFn: async () => {
      const page = await accountingSubmissionsBySource({
        source_type: SubmissionSourceType.employee_pay_statement,
        source_uuid: ref.statementUuid,
      });
      return (
        page.items?.find(
          (submission) => submission.recipient_type === SubmissionRecipientType.employee,
        ) ?? null
      );
    },
    enabled:
      enabled && Boolean(scopeKey) && Boolean(ref.statementUuid) && Boolean(ref.employeeUuid),
  });
};

/**
 * Sends the statement to its employee — email with its PDF, Telegram — or, when
 * it went out before, resends that submission on the channels picked; then the
 * statement's submissions are read again, so the header reads "Resend". Nobody
 * sends their own, and a statement without a number cannot go (the backend
 * answers 422 / 404).
 */
export const useSendStatementMutation = (ref: StatementSubmissionRef) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({
      submission,
      channels,
    }: {
      submission: Pick<SubmissionSummary, "uuid"> | null;
      channels: SubmissionChannel[];
    }) =>
      submission
        ? accountingSubmissionsResend(submission.uuid, { channels })
        : accountingSubmissionsSend({
            source_type: SubmissionSourceType.employee_pay_statement,
            source_uuid: ref.statementUuid,
            recipient_type: SubmissionRecipientType.employee,
            recipient_uuid: ref.employeeUuid,
            channels,
          }),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: employeePayKeys.submission(scopeKey, ref.statementUuid, ref.employeeUuid),
      }),
  });
};

/**
 * "Send statements" on a payroll run: every numbered statement on it goes to
 * its employee at once (`POST /accounting/employee-pay-runs/{uuid}/send-statements`).
 * The backend skips the ones already sent, the sender's own and the unnumbered,
 * and answers each statement's result. Afterwards every statement's submission
 * is read again, so their headers read "Resend".
 */
export const useSendRunStatementsMutation = (runUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (channels: EmployeePayRunSendChannelsItem[]) =>
      accountingEmployeePayRunsSendEmployeePayRunStatements(runUuid, { channels, resend: false }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: employeePayKeys.submissions(scopeKey) }),
  });
};
