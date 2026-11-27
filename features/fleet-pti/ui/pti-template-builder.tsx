"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  showApiErrorToast,
  showErrorToast,
  showSuccessToast,
  useScopedRouter,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import { Switch } from "@/shared/ui/components/switch";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { cn } from "@/shared/lib/cn";
import { IconArrowNarrowLeft, IconClipboardCheck, IconPlus } from "@/shared/ui/icons";

import { usePtiTemplateDetailQuery } from "../hooks/use-pti-template-detail-query";
import {
  useMakeDefaultPtiTemplateMutation,
  useUpdatePtiTemplateMutation,
} from "../hooks/use-pti-template-mutations";
import {
  draftToUpdate,
  draftsEqual,
  emptyDraftStep,
  emptyDraftTemplate,
  templateToDraft,
  type DraftStep,
  type DraftTemplate,
} from "../model/builder-state";
import type { PtiStepFormValues } from "../model/pti-step-schema";
import { CreatePtiTemplateDialog } from "./create-pti-template-dialog";
import { PtiDefaultBadge } from "./pti-default-badge";
import { SortableStepCard } from "./sortable-step-card";
import { StepEditorDialog } from "./step-editor-dialog";

export interface PtiTemplateBuilderProps {
  /** Template uuid, or "new" for a fresh template. */
  templateUuid: string;
  basePath?: string;
}

/**
 * A brand-new template is named/described/toggled active in
 * {@link CreatePtiTemplateDialog} up front and created from that alone — the
 * builder below only ever runs against a template that already has a real
 * uuid, so a step's instruction-image upload (scoped to the template) always
 * has something to attach to.
 */
export function PtiTemplateBuilder({ templateUuid, basePath }: PtiTemplateBuilderProps) {
  const router = useScopedRouter();
  const root = basePath ?? "/fleet/pti/templates";

  if (templateUuid === "new") {
    return <CreatePtiTemplateDialog open onCancel={() => router.push(root)} basePath={root} />;
  }

  return <ExistingPtiTemplateBuilder templateUuid={templateUuid} root={root} />;
}

function ExistingPtiTemplateBuilder({
  templateUuid,
  root,
}: {
  templateUuid: string;
  root: string;
}) {
  const router = useScopedRouter();
  const canSave = useCan(PERMISSIONS.PTI_UPDATE);

  const { data: template, isLoading } = usePtiTemplateDetailQuery(templateUuid);
  const updateMutation = useUpdatePtiTemplateMutation();
  const makeDefaultMutation = useMakeDefaultPtiTemplateMutation();

  const [draft, setDraft] = useState<DraftTemplate>(emptyDraftTemplate);
  const [baseline, setBaseline] = useState<DraftTemplate>(emptyDraftTemplate);
  const [hydrated, setHydrated] = useState(false);
  const [editingStep, setEditingStep] = useState<DraftStep | null>(null);
  const [pendingDeleteStep, setPendingDeleteStep] = useState<DraftStep | null>(null);

  useEffect(() => {
    if (template && !hydrated) {
      const next = templateToDraft(template);
      setDraft(next);
      setBaseline(next);
      setHydrated(true);
    }
  }, [template, hydrated]);

  const isDirty = useMemo(() => !draftsEqual(draft, baseline), [draft, baseline]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setDraft((prev) => {
      const from = prev.steps.findIndex((s) => s.id === active.id);
      const to = prev.steps.findIndex((s) => s.id === over.id);
      if (from < 0 || to < 0) return prev;
      return { ...prev, steps: arrayMove(prev.steps, from, to) };
    });
  };

  const handleSaveStep = (values: PtiStepFormValues) => {
    setDraft((prev) => {
      const exists = editingStep && prev.steps.some((s) => s.id === editingStep.id);
      if (exists) {
        return {
          ...prev,
          steps: prev.steps.map((s) =>
            s.id === editingStep!.id
              ? { ...s, ...values, description: values.description ?? "" }
              : s,
          ),
        };
      }
      const base = editingStep ?? emptyDraftStep();
      return {
        ...prev,
        steps: [...prev.steps, { ...base, ...values, description: values.description ?? "" }],
      };
    });
  };

  const handleSaveTemplate = async () => {
    if (!draft.name.trim()) {
      showErrorToast("Template name is required");
      return;
    }
    try {
      await updateMutation.mutateAsync({ uuid: templateUuid, data: draftToUpdate(draft) });
      setBaseline(draft);
      showSuccessToast("Template saved");
    } catch (error) {
      showApiErrorToast(error);
    }
  };

  const isSaving = updateMutation.isPending;
  const showLoading = isLoading || !hydrated;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      {/* Record-page bar, as on the occurrence and schedule pages: full-bleed
          with its own rule, standing in for the section's title and tabs. */}
      <header className="flex h-[54px] shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-4 py-3">
        <button
          type="button"
          onClick={() => router.push(root)}
          className="flex min-w-0 cursor-pointer items-center gap-2 text-label"
        >
          <IconArrowNarrowLeft className="size-6 shrink-0" aria-hidden="true" />
          <span className="truncate text-xl/8 font-medium">{template?.name ?? "PTI Template"}</span>
          {template?.is_default ? <PtiDefaultBadge /> : null}
        </button>

        <div className="flex shrink-0 items-center gap-2">
          {/* The saved state decides: an inactive checklist can't be scheduled. */}
          {canSave && template && template.is_active && !template.is_default ? (
            <Button
              variant="outline"
              onClick={() => makeDefaultMutation.mutate(templateUuid)}
              disabled={makeDefaultMutation.isPending}
              className="h-9 cursor-pointer rounded-[10px] shadow-none"
            >
              {makeDefaultMutation.isPending ? <Spinner className="mr-2" /> : null}
              Make default
            </Button>
          ) : null}
          {isDirty ? (
            <Button
              variant="outline"
              onClick={() => setDraft(baseline)}
              disabled={isSaving}
              className="h-9 cursor-pointer rounded-[10px] shadow-none"
            >
              Cancel
            </Button>
          ) : null}
          {canSave ? (
            <Button
              onClick={() => void handleSaveTemplate()}
              disabled={isSaving || !isDirty}
              className="h-9 cursor-pointer rounded-xl shadow-none"
            >
              {isSaving ? <Spinner className="mr-2" /> : null}
              Save
            </Button>
          ) : null}
        </div>
      </header>

      {showLoading ? (
        <div className="flex flex-col gap-2 p-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : (
        // Panels separated by 4px `bg-surface-secondary` gutters (same canon as
        // the fleet task / maintenance detail pages) — MAIN: the step list,
        // RAIL (412px): the template's own name / description / active.
        <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto bg-surface-secondary pt-1 xl:flex-row">
          <main className="flex min-w-0 flex-1 flex-col gap-3 bg-surface p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg/6 font-semibold text-label">Template steps</h2>
              <Button
                type="button"
                variant="outline"
                className="h-9 cursor-pointer gap-1.5 rounded-[10px] border-primary text-primary shadow-none hover:text-primary"
                onClick={() => setEditingStep(emptyDraftStep())}
              >
                <IconPlus className="size-4" aria-hidden="true" />
                Add steps
              </Button>
            </div>

            {draft.steps.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line p-8 text-center">
                <IconClipboardCheck className="size-6 text-label-tertiary" aria-hidden="true" />
                <p className="text-sm font-medium text-label-tertiary">
                  No steps yet. Add the first inspection step.
                </p>
              </div>
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={draft.steps.map((s) => s.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="flex flex-col gap-1.5">
                    {draft.steps.map((step, index) => (
                      <SortableStepCard
                        key={step.id}
                        step={step}
                        index={index}
                        onEdit={() => setEditingStep(step)}
                        onDelete={() => setPendingDeleteStep(step)}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </main>

          <aside className="flex w-full shrink-0 flex-col gap-3 bg-surface p-4 xl:w-[412px]">
            <h2 className="text-lg/6 font-semibold text-label">Templates info</h2>
            <div className="flex flex-col gap-2">
              <div className="group relative">
                <FloatingLabel standalone floated={Boolean(draft.name)}>
                  Name <span className="text-accent-red">*</span>
                </FloatingLabel>
                <Input
                  value={draft.name}
                  onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                  className={cn(
                    floatingFieldInputClassName,
                    draft.name && floatingFieldFloatedPadding,
                  )}
                />
              </div>

              <Textarea
                value={draft.description}
                onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
                placeholder="Description"
                className="h-[110px] resize-none rounded-[14px] border-line bg-surface p-3 text-sm font-medium text-label shadow-none placeholder:text-label-secondary"
              />

              <div className="flex min-h-16 min-w-0 items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3 py-2.5">
                <div className="flex min-w-0 flex-col justify-center gap-0.5">
                  <label
                    htmlFor="pti-active"
                    className="min-w-0 truncate text-sm font-medium text-label"
                  >
                    Active
                  </label>
                  <p className="text-xs/4 font-medium text-label-secondary">
                    Inactive templates can&apos;t be scheduled for drivers.
                  </p>
                </div>
                <Switch
                  id="pti-active"
                  checked={draft.is_active}
                  onCheckedChange={(v) => setDraft((p) => ({ ...p, is_active: v }))}
                />
              </div>
            </div>
          </aside>
        </div>
      )}

      <StepEditorDialog
        open={editingStep !== null}
        step={editingStep}
        templateUuid={templateUuid}
        onClose={() => setEditingStep(null)}
        onSave={handleSaveStep}
      />

      <ConfirmDialog
        open={pendingDeleteStep !== null}
        onOpenChange={(o) => (!o ? setPendingDeleteStep(null) : undefined)}
        title="Delete this step?"
        description={
          <>
            {pendingDeleteStep?.label || "This step"} will be removed from the template. This takes
            effect when you save.
          </>
        }
        onConfirm={() => {
          if (pendingDeleteStep) {
            setDraft((p) => ({
              ...p,
              steps: p.steps.filter((s) => s.id !== pendingDeleteStep.id),
            }));
          }
          setPendingDeleteStep(null);
        }}
      />
    </div>
  );
}

export default PtiTemplateBuilder;
