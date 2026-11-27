"use client";

import type { WorkflowTemplateRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { IconEdit02 } from "@/shared/ui/icons";

import { claimStagesHref } from "../model/claim-stages-route";
import { isEditableTemplateKind } from "../model/template-form";
import { ScopedLink } from "@/shared/ui";

export interface EditClaimTemplateButtonProps {
  /** The kind picked in "Add a matter" (`ticket` / `preventability` render nothing). */
  template: WorkflowTemplateRead;
  /**
   * Kept for the `TemplateEditorSlot` contract; unused now that the template is
   * edited on its Administration page (the panel re-reads the kinds on return).
   */
  onSaved?: (template: WorkflowTemplateRead) => void;
}

/**
 * "Edit the template" beside the picked kind in "Add a matter" (claim:update):
 * a link to Administration › Safety › Claim stages on that kind, same tab.
 */
export function EditClaimTemplateButton({ template }: EditClaimTemplateButtonProps) {
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);

  if (!canUpdate || !isEditableTemplateKind(template.kind)) return null;

  return (
    <ScopedLink
      href={claimStagesHref(template.kind)}
      className="inline-flex h-8 items-center gap-1.5 text-[13px]/5 font-medium text-primary hover:underline"
    >
      <IconEdit02 className="size-4" aria-hidden />
      Edit the template
    </ScopedLink>
  );
}
