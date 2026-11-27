import { useQuery } from "@tanstack/react-query";

import { safetyKeys } from "@/entities/safety";
import {
  claimsClaimWorkflowTemplates,
  claimsNextClaimNumber,
} from "@/shared/api/generated/claims/claims";
import type { WorkflowTemplateRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { companyRequestOptions, useScopeKey } from "@/shared/tenancy";

/**
 * `GET /claims/next-number?company_uuid=` — the New claim form's number hint
 * (`CLM-2026-0042`). A hint only: a claim created first takes it. Waits for
 * the claim's company (several selected → the form's company field).
 */
export const useNextClaimNumberQuery = (companyUuid: string | null) => {
  const scopeKey = useScopeKey();
  const canCreate = useCan(PERMISSIONS.CLAIM_CREATE);
  return useQuery({
    queryKey: safetyKeys.sub(scopeKey, "claims", "next-number", companyUuid),
    queryFn: () =>
      claimsNextClaimNumber({ company_uuid: companyUuid }, companyRequestOptions(companyUuid)),
    enabled: Boolean(scopeKey) && Boolean(companyUuid) && canCreate,
    select: (data) => data.claim_id,
  });
};

/** `GET /claims/workflow-templates` for one company — each kind's stages, with their `key`. */
export const useClaimWorkflowTemplatesQuery = (companyUuid: string | null) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);
  return useQuery({
    queryKey: safetyKeys.sub(scopeKey, "claims", "workflow-templates", companyUuid),
    queryFn: () => claimsClaimWorkflowTemplates(undefined, companyRequestOptions(companyUuid)),
    enabled: Boolean(scopeKey) && Boolean(companyUuid) && canRead,
  });
};

/**
 * "Entered late? Start at…" (handoff 27): the later stages of the template
 * the claim's kind and direction pick. The first stage is where a claim
 * starts anyway, and Closed is never a start.
 */
export const claimStartStageOptions = (
  templates: readonly WorkflowTemplateRead[] | undefined,
  claimType: string | null | undefined,
  direction: string | null | undefined,
): { value: string; label: string }[] => {
  if (!templates || !claimType) return [];
  const ofKind = templates.filter((template) => template.claim_type === claimType);
  const template =
    ofKind.find((candidate) => candidate.direction === direction) ??
    ofKind.find((candidate) => !candidate.direction) ??
    ofKind[0];
  return (template?.stages ?? [])
    .slice(1)
    .filter((stage) => stage.key && stage.key !== "closed" && stage.stage_key !== "closed")
    .map((stage) => ({ value: stage.key as string, label: stage.name }));
};
