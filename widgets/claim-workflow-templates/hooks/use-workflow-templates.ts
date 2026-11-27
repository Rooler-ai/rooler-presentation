import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { safetyKeys } from "@/entities/safety";
import type { QueryScope } from "@/shared/api/create-query-keys";
import {
  claimsClaimWorkflowTemplates,
  claimsEditClaimWorkflowTemplate,
  claimsResetClaimWorkflowTemplate,
} from "@/shared/api/generated/claims/claims";
import type { WorkflowTemplateIn } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import type { EditableTemplateKind } from "../model/template-form";
import { useScopeKey } from "@/shared/tenancy";

/** `GET /claims/workflow-templates` with no file — the Claims board's "Claim stages". */
export const workflowTemplateKeys = {
  list: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, "claims", "workflow-templates"),
};

/**
 * Every cached template list: the board's, and each file's "Add a matter" kinds
 * (`safetyKeys.sub(cid, "incident_files", "workflow-templates", fileUuid)` — a prefix match).
 */
const templateListKeys = (scopeKey: QueryScope) => [
  workflowTemplateKeys.list(scopeKey),
  safetyKeys.sub(scopeKey, "incident_files", "workflow-templates"),
];

export const useWorkflowTemplatesListQuery = (enabled: boolean) => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);
  return useQuery({
    queryKey: workflowTemplateKeys.list(scopeKey),
    queryFn: ({ signal }) => claimsClaimWorkflowTemplates(undefined, { signal }),
    enabled: Boolean(scopeKey) && canRead && enabled,
  });
};

const useInvalidateTemplates = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useCallback(
    () =>
      Promise.all(
        templateListKeys(scopeKey).map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      ),
    [scopeKey, queryClient],
  );
};

/** `PUT /claims/workflow-templates/{kind}`. A 422 is shown inline by the dialog. */
export const useEditWorkflowTemplateMutation = () => {
  const invalidate = useInvalidateTemplates();
  return useMutation({
    mutationFn: ({ kind, body }: { kind: EditableTemplateKind; body: WorkflowTemplateIn }) =>
      claimsEditClaimWorkflowTemplate(kind, body),
    onSuccess: () => invalidate(),
  });
};

/** `DELETE /claims/workflow-templates/{kind}` → Rooler's default. */
export const useResetWorkflowTemplateMutation = () => {
  const invalidate = useInvalidateTemplates();
  return useMutation({
    mutationFn: (kind: EditableTemplateKind) => claimsResetClaimWorkflowTemplate(kind),
    onSuccess: () => invalidate(),
    onError: (error) => showApiErrorToast(error, "Couldn't reset the stages"),
  });
};
