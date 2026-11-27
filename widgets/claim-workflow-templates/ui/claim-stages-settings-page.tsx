"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";

import type { WorkflowTemplateRead } from "@/shared/api/generated/models";
import { ConfirmDialog, SegmentedControl, useScopedRouter } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingsPageHeader } from "@/shared/ui/settings-page";

import { useWorkflowTemplatesListQuery } from "../hooks/use-workflow-templates";
import {
  CLAIM_STAGES_KIND_PARAM,
  claimStagesHref,
  pickTemplateKind,
} from "../model/claim-stages-route";
import { isEditableTemplateKind, type EditableTemplateKind } from "../model/template-form";
import { ClaimStagesSettingsForm } from "./claim-stages-settings-form";

const TITLE = "Claim stages";
const DESCRIPTION =
  "The stages and tasks a new claim starts with, for each kind of claim. Existing claims keep their stages.";

/**
 * Administration › Safety › Claim stages (handoff 08 "Editing the company's
 * templates"): `GET /claims/workflow-templates`, one editable kind per
 * `?kind=`, saved whole with `PUT /claims/workflow-templates/{kind}` or reset
 * with `DELETE`. Read-only without `claim:update`.
 */
export function ClaimStagesSettingsPage() {
  const router = useScopedRouter();
  const requested = useSearchParams().get(CLAIM_STAGES_KIND_PARAM);
  const list = useWorkflowTemplatesListQuery(true);

  /** The form has unsaved edits — switching kind asks first. */
  const [dirty, setDirty] = useState(false);
  const [pendingKind, setPendingKind] = useState<EditableTemplateKind | null>(null);

  const kinds = (list.data ?? []).filter((t) => isEditableTemplateKind(t.kind));
  const kind = pickTemplateKind(kinds, requested);
  const template = kinds.find((t) => t.kind === kind) ?? null;

  const goToKind = (next: EditableTemplateKind) => {
    setPendingKind(null);
    setDirty(false);
    router.replace(claimStagesHref(next), { scroll: false });
  };

  const onKindChange = (next: EditableTemplateKind) => {
    if (next === kind) return;
    if (dirty) setPendingKind(next);
    else goToKind(next);
  };

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      {list.isPending ? (
        <>
          <SettingsPageHeader title={TITLE} description={DESCRIPTION} />
          <div className="flex flex-col gap-3" aria-busy>
            <Skeleton className="h-72 rounded-2xl" />
            <Skeleton className="h-48 rounded-2xl" />
          </div>
        </>
      ) : list.isError || !template ? (
        <>
          <SettingsPageHeader title={TITLE} description={DESCRIPTION} />
          <CompactErrorFallback
            message="Couldn't load the claim stages."
            onRetry={() => void list.refetch()}
          />
        </>
      ) : (
        <ClaimStagesSettingsForm
          key={template.kind}
          template={template}
          title={TITLE}
          description={DESCRIPTION}
          kindPicker={<KindPicker kinds={kinds} value={template.kind} onChange={onKindChange} />}
          onDirtyChange={setDirty}
        />
      )}

      <ConfirmDialog
        open={pendingKind !== null}
        onOpenChange={(open) => (open ? null : setPendingKind(null))}
        title="Discard your changes?"
        description="Your unsaved changes to these stages are lost when you switch to another kind."
        confirmLabel="Discard"
        onConfirm={() => (pendingKind ? goToKind(pendingKind) : undefined)}
      />
    </div>
  );
}

function KindPicker({
  kinds,
  value,
  onChange,
}: {
  kinds: readonly WorkflowTemplateRead[];
  value: string;
  onChange: (kind: EditableTemplateKind) => void;
}) {
  return (
    <SegmentedControl
      ariaLabel="Kind of claim"
      value={value}
      onValueChange={(next) => (isEditableTemplateKind(next) ? onChange(next) : undefined)}
      options={kinds.map((t) => ({ value: t.kind, label: t.label }))}
    />
  );
}
