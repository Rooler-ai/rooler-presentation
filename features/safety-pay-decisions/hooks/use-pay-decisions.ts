"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { safetyKeys } from "@/entities/safety/api";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import type {
  PayDecisionApprove,
  PayDecisionRead,
  PayDecisionReason,
  PayDecisionReverse,
} from "@/shared/api/generated/models";
import {
  safetyPayDecisionsApprovePayDecision,
  safetyPayDecisionsGetPayDecision,
  safetyPayDecisionsListPayDecisions,
  safetyPayDecisionsReopenPayDecision,
  safetyPayDecisionsReversePayDecision,
  safetyPayDecisionsWaivePayDecision,
} from "@/shared/api/generated/safety-pay-decisions/safety-pay-decisions";
import { httpStatusOf, logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";

import { payDecisionKeys } from "../api/query-keys";
import { isLeaseListConflict, isMinimumWageConflict } from "../lib/pay-decision-format";

const PAGE_SIZE = 50;

/** Safety › Pay decisions (`GET /safety/pay-decisions`, querykit). */
export function usePayDecisions(params: { filters?: string; sort?: string; search?: string }) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.PAY_DECISION_READ);
  return useInfiniteListQuery({
    queryKey: payDecisionKeys.list(scopeKey, params),
    queryFn: (page) => safetyPayDecisionsListPayDecisions({ ...params, page, limit: PAGE_SIZE }),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/** `GET /safety/pay-decisions/{uuid}` — the open decision of the dialog. */
export function usePayDecision(decisionUuid: string | null) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.PAY_DECISION_READ);
  return useQuery({
    queryKey: payDecisionKeys.detail(scopeKey, decisionUuid ?? ""),
    queryFn: () => safetyPayDecisionsGetPayDecision(decisionUuid ?? ""),
    enabled: Boolean(scopeKey) && Boolean(decisionUuid) && canRead,
  });
}

export type PayDecisionCommand = "approve" | "waive" | "reopen" | "reverse";

const SUCCESS: Record<PayDecisionCommand, string> = {
  approve: "Decision approved",
  waive: "Decision waived",
  reopen: "Decision reopened",
  reverse: "Reversal proposed",
};

const FAILURE: Record<PayDecisionCommand, string> = {
  approve: "Couldn't approve the decision",
  waive: "Couldn't waive the decision",
  reopen: "Couldn't reopen the decision",
  reverse: "Couldn't reverse the decision",
};

type CommandInput =
  | { command: "approve"; body: PayDecisionApprove }
  | { command: "waive"; body: PayDecisionReason }
  | { command: "reopen"; body: PayDecisionReason }
  | { command: "reverse"; body: PayDecisionReverse };

const run = (decisionUuid: string, input: CommandInput): Promise<PayDecisionRead> => {
  switch (input.command) {
    case "approve":
      return safetyPayDecisionsApprovePayDecision(decisionUuid, input.body);
    case "waive":
      return safetyPayDecisionsWaivePayDecision(decisionUuid, input.body);
    case "reopen":
      return safetyPayDecisionsReopenPayDecision(decisionUuid, input.body);
    case "reverse":
      return safetyPayDecisionsReversePayDecision(decisionUuid, input.body);
  }
};

/**
 * Everything a decision's command moves: the queue and the open decision
 * (`pay_decisions`), the driver's discipline (`events`), the inspection's Pay
 * card and pay close-out (`inspections`), and the incident file's Driver's share
 * (`incident_files`).
 */
const useInvalidateDecisionViews = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: payDecisionKeys.root(scopeKey) }),
      queryClient.invalidateQueries({ queryKey: safetyKeys.events(scopeKey) }),
      queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "inspections") }),
      queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "incident_files") }),
      // The inspection page's own cache (`inspectionsKeys` in features/inspection,
      // root "inspections", not under safetyKeys): its Pay card and pay close-out.
      queryClient.invalidateQueries({ queryKey: ["inspections"] }),
    ]);
};

/**
 * The decision's commands (`POST …/{uuid}/approve | waive | reopen | reverse`).
 * Each returns a decision — the same one, or for `reverse` the NEW reversal
 * (201) — which is written into the cache. Afterwards every view the decision
 * shows on refetches (`useInvalidateDecisionViews`).
 *
 * A refusal toasts the backend's sentence, except approve's lease and
 * minimum-wage 409s: the approve form answers those inline (one place, not a
 * toast too). A 409 also refetches: the decision may have moved meanwhile
 * (a dispute put it On hold), and the dialog should show where it stands.
 */
export function usePayDecisionCommand(decisionUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const invalidate = useInvalidateDecisionViews();
  return useMutation({
    mutationKey: ["safety-pay-decisions", "command", decisionUuid],
    mutationFn: (input: CommandInput) => run(decisionUuid, input),
    onSuccess: (decision, input) => {
      queryClient.setQueryData(payDecisionKeys.detail(scopeKey, decision.uuid), decision);
      showSuccessToast(SUCCESS[input.command]);
      return invalidate();
    },
    onError: (error, input) => {
      if (httpStatusOf(error) === 409) void invalidate().catch(logger.captureException);
      const answeredInline =
        input.command === "approve" && (isLeaseListConflict(error) || isMinimumWageConflict(error));
      if (!answeredInline) showApiErrorToast(error, FAILURE[input.command]);
    },
  });
}
