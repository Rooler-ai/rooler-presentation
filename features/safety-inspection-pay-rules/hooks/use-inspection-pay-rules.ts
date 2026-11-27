"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// Deep import: see `../api/query-keys`.
import { safetyKeys } from "@/entities/safety/api";
import type { PreviewRequest, RuleSetSave } from "@/shared/api/generated/models";
import { safetyPayDecisionsPreviewInspectionPay } from "@/shared/api/generated/safety-pay-decisions/safety-pay-decisions";
import {
  settingsSafetyGetInspectionPayRules,
  settingsSafetyListInspectionPayRuleVersions,
  settingsSafetySaveInspectionPayRules,
} from "@/shared/api/generated/settings-—-safety/settings-—-safety";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { inspectionPayRuleKeys } from "../api/query-keys";

/** `GET /settings/safety/inspection-pay-rules` — the page sits behind `RequireSingleCompany`. */
export function useInspectionPayRules() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.PAY_DECISION_READ);
  return useQuery({
    queryKey: inspectionPayRuleKeys.page(scopeKey),
    queryFn: () => settingsSafetyGetInspectionPayRules(),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/** `GET /settings/safety/inspection-pay-rules/versions` — newest first, for the history list. */
export function useInspectionPayRuleVersions() {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.PAY_DECISION_READ);
  return useQuery({
    queryKey: inspectionPayRuleKeys.versions(scopeKey),
    queryFn: () => settingsSafetyListInspectionPayRuleVersions(),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/**
 * `POST /settings/safety/inspection-pay-rules` — saves a new version from
 * `effective_from`. On success the whole `pay_decisions` area refetches: the
 * page and the version list live under it (`inspectionPayRuleKeys`), and so
 * does the queue (open decisions are recomputed under the new rules).
 */
export function useSaveInspectionPayRules() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationKey: ["safety", "inspection-pay-rules", "save"],
    mutationFn: (body: RuleSetSave) => settingsSafetySaveInspectionPayRules(body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: safetyKeys.area(scopeKey, "pay_decisions") }),
  });
}

/**
 * `POST /safety/inspection-pay-rules/preview` — "what would this cost?" for one
 * inspection without saving. The page always sends the editor's unsaved
 * `rules`; left out, the server previews the version in effect (409 when none
 * is saved yet).
 */
export function usePreviewInspectionPay() {
  const canRead = useCan(PERMISSIONS.PAY_DECISION_READ);
  return useMutation({
    mutationKey: ["safety", "inspection-pay-rules", "preview"],
    mutationFn: (body: PreviewRequest) => {
      if (!canRead) return Promise.reject(new Error("Missing pay_decision:read"));
      return safetyPayDecisionsPreviewInspectionPay(body);
    },
  });
}
