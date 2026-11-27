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
import { ArrowLeft, CalendarDays, CirclePlus, Layers, ListChecks } from "lucide-react";

import { ConfirmDialog, showErrorToast, showSuccessToast, useScopedRouter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import { Switch } from "@/shared/ui/components/switch";
import { Label } from "@/shared/ui/components/label";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { getErrorMessage } from "@/shared/lib/errors";

import { useOnboardingTemplateDetailQuery } from "../hooks/use-onboarding-template-detail-query";
import { useCreateOnboardingTemplateMutation } from "../hooks/use-onboarding-template-mutations";
import { useOnboardingTemplateSave } from "../hooks/use-onboarding-template-save";
import {
  draftToCreate,
  draftsEqual,
  emptyDraftStage,
  emptyDraftTask,
  emptyDraftTemplate,
  templateToDraft,
  type DraftStage,
  type DraftTask,
  type DraftTemplate,
} from "../model/builder-state";
import { CONTRACT_TYPE_OPTIONS } from "../model/labels";
import type { StageFormValues } from "../model/stage-schema";
import type { TaskFormValues } from "../model/task-schema";
import { ContractType } from "../model/types";
import { SortableStageCard } from "./sortable-stage-card";
import { StageEditorPanel } from "./stage-editor-panel";
import { TaskEditorPanel } from "./task-editor-panel";

export interface OnboardingTemplateBuilderProps {
  /** Template uuid, or "new" for a fresh template. */
  templateUuid: string;
  /** Root the individual templates hang off, e.g. `.../boarding-templates/onboarding`. */
  basePath?: string;
  /** Where "Back to Templates" returns to — the tabbed list page. */
  listPath?: string;
}

const CONTRACT_NONE = "__none__";

/**
 * Visualizes onboarding as a vertical timeline rail: each stage hangs off a
 * dot on the rail, with its tasks stacked beneath. The day-chip beside each
 * dot encodes `expected_duration_days` so the rail reads as a literal journey
 * map — order and durations live in the same place.
 */
export function OnboardingTemplateBuilder({
  templateUuid,
  basePath,
  listPath,
}: OnboardingTemplateBuilderProps) {
  const router = useScopedRouter();
  const isNew = templateUuid === "new";
  const root = basePath ?? "/company-settings/boarding-templates/onboarding";
  const backTo = listPath ?? root;

  const { data: template, isLoading } = useOnboardingTemplateDetailQuery(
    isNew ? null : templateUuid,
  );
  const createMutation = useCreateOnboardingTemplateMutation();
  const { save, isSaving: isApplyingDiff } = useOnboardingTemplateSave(templateUuid);

  const [draft, setDraft] = useState<DraftTemplate>(emptyDraftTemplate);
  const [baseline, setBaseline] = useState<DraftTemplate>(emptyDraftTemplate);
  const [hydrated, setHydrated] = useState(isNew);

  const canCreateTemplate = useCan(PERMISSIONS.ONBOARDING_TEMPLATE_CREATE);
  const canUpdateTemplate = useCan(PERMISSIONS.ONBOARDING_TEMPLATE_UPDATE);
  const canSaveTemplate = isNew ? canCreateTemplate : canUpdateTemplate;

  // Stage editor state. Creates are transient: the draft stage lives ONLY in
  // editor state until Save commits it. Closing the panel without saving
  // simply drops it. Edits reference an already-committed stage by id.
  type StageEditorState = { mode: "create"; draft: DraftStage } | { mode: "edit"; stageId: string };
  const [stageEditor, setStageEditor] = useState<StageEditorState | null>(null);
  const [pendingDeleteStageId, setPendingDeleteStageId] = useState<string | null>(null);

  // Same transient pattern for tasks: create lives in editor state, edit
  // references the committed task by stageId + taskId.
  type TaskEditorState =
    | { mode: "create"; stageId: string; draft: DraftTask }
    | { mode: "edit"; stageId: string; taskId: string };
  const [taskEditor, setTaskEditor] = useState<TaskEditorState | null>(null);
  const [pendingDeleteTask, setPendingDeleteTask] = useState<{
    stageId: string;
    taskId: string;
  } | null>(null);

  // Hydrate the draft once the template loads (edit mode only).
  useEffect(() => {
    if (!isNew && template && !hydrated) {
      const next = templateToDraft(template);
      setDraft(next);
      setBaseline(next);
      setHydrated(true);
    }
  }, [isNew, template, hydrated]);

  const isDirty = useMemo(() => !draftsEqual(draft, baseline), [draft, baseline]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleReorderStages = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setDraft((prev) => {
      const from = prev.stages.findIndex((s) => s.id === active.id);
      const to = prev.stages.findIndex((s) => s.id === over.id);
      if (from < 0 || to < 0) return prev;
      return { ...prev, stages: arrayMove(prev.stages, from, to) };
    });
  };

  const handleReorderTasks = (stageId: string) => (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setDraft((prev) => ({
      ...prev,
      stages: prev.stages.map((stage) => {
        if (stage.id !== stageId) return stage;
        const from = stage.tasks.findIndex((t) => t.id === active.id);
        const to = stage.tasks.findIndex((t) => t.id === over.id);
        if (from < 0 || to < 0) return stage;
        return { ...stage, tasks: arrayMove(stage.tasks, from, to) };
      }),
    }));
  };

  // Stage shown in the editor panel — either the transient create draft, or
  // the committed stage looked up by id. Null = panel closed.
  const editingStage: DraftStage | null = useMemo(() => {
    if (!stageEditor) return null;
    if (stageEditor.mode === "create") return stageEditor.draft;
    return draft.stages.find((s) => s.id === stageEditor.stageId) ?? null;
  }, [stageEditor, draft.stages]);

  // Task shown in the editor panel — transient draft on create, committed
  // task on edit. Null = panel closed.
  const editingTaskDraft: DraftTask | null = useMemo(() => {
    if (!taskEditor) return null;
    if (taskEditor.mode === "create") return taskEditor.draft;
    const stage = draft.stages.find((s) => s.id === taskEditor.stageId);
    return stage?.tasks.find((t) => t.id === taskEditor.taskId) ?? null;
  }, [taskEditor, draft.stages]);

  const handleAddStage = () => {
    setStageEditor({ mode: "create", draft: emptyDraftStage() });
  };

  const handleSaveStage = (values: StageFormValues) => {
    if (!stageEditor) return;
    const patchStage = (stage: DraftStage): DraftStage => ({
      ...stage,
      title: values.title,
      description: values.description ?? "",
      is_final: values.is_final,
      expected_duration_days: values.expected_duration_days,
      auto_progress_on_completion: values.auto_progress_on_completion,
      notify_on_entry: values.notify_on_entry,
    });
    if (stageEditor.mode === "create") {
      setDraft((prev) => ({ ...prev, stages: [...prev.stages, patchStage(stageEditor.draft)] }));
    } else {
      const { stageId } = stageEditor;
      setDraft((prev) => ({
        ...prev,
        stages: prev.stages.map((stage) => (stage.id === stageId ? patchStage(stage) : stage)),
      }));
    }
  };

  const handleConfirmDeleteStage = () => {
    if (!pendingDeleteStageId) return;
    setDraft((prev) => ({
      ...prev,
      stages: prev.stages.filter((s) => s.id !== pendingDeleteStageId),
    }));
    setPendingDeleteStageId(null);
  };

  const handleAddTask = (stageId: string) => {
    setTaskEditor({ mode: "create", stageId, draft: emptyDraftTask() });
  };

  const handleSaveTask = (values: TaskFormValues) => {
    if (!taskEditor) return;
    const patchTask = (task: DraftTask): DraftTask => ({
      ...task,
      title: values.title,
      description: values.description ?? "",
      instructions: values.instructions ?? "",
      is_required: values.is_required,
      requires_document_upload: values.requires_document_upload,
      requires_approval: values.requires_approval,
      task_owner: values.task_owner,
      default_assignee_user_uuid: values.default_assignee_user_uuid,
      estimated_duration_hours: values.estimated_duration_hours,
      due_days_from_stage_entry: values.due_days_from_stage_entry,
    });
    if (taskEditor.mode === "create") {
      const { stageId } = taskEditor;
      setDraft((prev) => ({
        ...prev,
        stages: prev.stages.map((stage) =>
          stage.id === stageId
            ? { ...stage, tasks: [...stage.tasks, patchTask(taskEditor.draft)] }
            : stage,
        ),
      }));
    } else {
      const { stageId, taskId } = taskEditor;
      setDraft((prev) => ({
        ...prev,
        stages: prev.stages.map((stage) =>
          stage.id === stageId
            ? {
                ...stage,
                tasks: stage.tasks.map((task) => (task.id === taskId ? patchTask(task) : task)),
              }
            : stage,
        ),
      }));
    }
  };

  const handleConfirmDeleteTask = () => {
    if (!pendingDeleteTask) return;
    setDraft((prev) => ({
      ...prev,
      stages: prev.stages.map((stage) =>
        stage.id === pendingDeleteTask.stageId
          ? { ...stage, tasks: stage.tasks.filter((t) => t.id !== pendingDeleteTask.taskId) }
          : stage,
      ),
    }));
    setPendingDeleteTask(null);
  };

  const handleSaveTemplate = async () => {
    if (!draft.name.trim()) {
      showErrorToast("Template name is required");
      return;
    }
    try {
      if (isNew) {
        const created = await createMutation.mutateAsync(draftToCreate(draft));
        showSuccessToast("Template created");
        router.replace(`${root}/${created.uuid}`);
      } else {
        await save(draft, baseline);
        setBaseline(draft);
        showSuccessToast("Template saved");
      }
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  // Cumulative day per stage = 1 + sum(prev durations, default 0). Re-computed
  // on every render so reordering / editing durations updates the rail live.
  const dayRanges = useMemo(() => {
    let cursor = 1;
    return draft.stages.map((stage) => {
      const duration = stage.expected_duration_days;
      const start = cursor;
      const end = duration !== null && duration > 0 ? start + duration - 1 : null;
      cursor = end !== null ? end + 1 : cursor + 1;
      return { start, end };
    });
  }, [draft.stages]);

  const stageIds = useMemo(() => draft.stages.map((s) => s.id), [draft.stages]);

  // Subtitle counter — telegraphs scope at a glance. Total days = the
  // cumulative end of the last stage, or the cursor position when no
  // duration was specified.
  const counters = useMemo(() => {
    const stages = draft.stages.length;
    const tasks = draft.stages.reduce((sum, s) => sum + s.tasks.length, 0);
    const last = dayRanges[dayRanges.length - 1];
    const days = !last ? 0 : last.end !== null ? last.end : last.start;
    return { stages, tasks, days };
  }, [draft.stages, dayRanges]);

  const isSaving = createMutation.isPending || isApplyingDiff;
  const showLoading = !isNew && (isLoading || !hydrated);

  const pendingDeleteStage = pendingDeleteStageId
    ? (draft.stages.find((s) => s.id === pendingDeleteStageId) ?? null)
    : null;

  const pendingDeleteTaskDraft = pendingDeleteTask
    ? (draft.stages
        .find((s) => s.id === pendingDeleteTask.stageId)
        ?.tasks.find((t) => t.id === pendingDeleteTask.taskId) ?? null)
    : null;

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      {/* 55px header bar, full-bleed with its own rule — back, the counter
          chips and the actions, the same shell every record page uses. The
          title lives in the Template rail node below, so the page reads as one
          continuous timeline instead of a header bolted on top of a list. */}
      <div className="flex h-[55px] shrink-0 items-center gap-3 border-b border-line bg-surface px-4">
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-fit cursor-pointer gap-2"
          onClick={() => router.push(backTo)}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Templates
        </Button>
        <div className="flex flex-1 items-center gap-4 text-xs text-muted-foreground tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5" />
            <span className="text-foreground">{counters.stages}</span>
            {counters.stages === 1 ? "stage" : "stages"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ListChecks className="h-3.5 w-3.5" />
            <span className="text-foreground">{counters.tasks}</span>
            {counters.tasks === 1 ? "task" : "tasks"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5" />
            <span className="text-foreground">~{counters.days}</span>
            {counters.days === 1 ? "day" : "days"}
          </span>
        </div>
        {isDirty ? (
          <Button
            variant="outline"
            onClick={() => setDraft(baseline)}
            disabled={isSaving}
            className="h-8 cursor-pointer"
          >
            Cancel
          </Button>
        ) : null}
        {canSaveTemplate ? (
          <Button
            onClick={handleSaveTemplate}
            disabled={isSaving || !isDirty}
            className="h-8 cursor-pointer"
          >
            {isSaving ? <Spinner className="mr-2" /> : null}
            {isNew ? "Create" : "Save"}
          </Button>
        ) : null}
      </div>

      <div className="flex min-h-0 w-full max-w-4xl flex-1 flex-col gap-6 px-4 pt-4 pb-4">
        {showLoading ? (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto pr-1">
            {/* Template metadata — identity + scope. Sits ABOVE the timeline as
              its own section; the rail is reserved for stage structure. */}
            <section className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
                <div className="grid gap-1.5">
                  <Label htmlFor="onb-name" className="text-xs text-muted-foreground">
                    Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="onb-name"
                    value={draft.name}
                    onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Owner operator onboarding"
                    className="h-9 text-base font-medium"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="onb-contract" className="text-xs text-muted-foreground">
                    Contract type
                  </Label>
                  <Select
                    value={draft.contract_type ?? CONTRACT_NONE}
                    onValueChange={(value) =>
                      setDraft((p) => ({
                        ...p,
                        contract_type: value === CONTRACT_NONE ? null : (value as ContractType),
                      }))
                    }
                  >
                    <SelectTrigger id="onb-contract" className="h-9">
                      <SelectValue placeholder="Any contract" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={CONTRACT_NONE}>Any contract</SelectItem>
                      {CONTRACT_TYPE_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="onb-description" className="text-xs text-muted-foreground">
                  Description
                </Label>
                <Textarea
                  id="onb-description"
                  value={draft.description}
                  onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
                  rows={2}
                  placeholder="When to use this template"
                />
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
                <label htmlFor="onb-active" className="flex cursor-pointer items-center gap-2">
                  <Switch
                    id="onb-active"
                    checked={draft.is_active}
                    onCheckedChange={(v) => setDraft((p) => ({ ...p, is_active: v }))}
                  />
                  <span>Active</span>
                  <span className="text-xs text-muted-foreground">— can start processes</span>
                </label>
                <label htmlFor="onb-default" className="flex cursor-pointer items-center gap-2">
                  <Switch
                    id="onb-default"
                    checked={draft.is_default}
                    onCheckedChange={(v) => setDraft((p) => ({ ...p, is_default: v }))}
                  />
                  <span>Default</span>
                  <span className="text-xs text-muted-foreground">
                    — auto-applied when nothing more specific matches
                  </span>
                </label>
              </div>
            </section>

            {/* Stages timeline — owns its own section, separated from metadata. */}
            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-border/60 pb-2">
                <div className="flex items-baseline gap-3">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Stages
                  </h2>
                  {draft.stages.length > 0 ? (
                    <p className="text-xs text-muted-foreground">Drag to reorder.</p>
                  ) : null}
                </div>
                <Button variant="outline" size="sm" className="h-8" onClick={handleAddStage}>
                  <CirclePlus className="mr-2 h-4 w-4" />
                  Add stage
                </Button>
              </div>

              {draft.stages.length > 0 ? (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleReorderStages}
                >
                  <SortableContext items={stageIds} strategy={verticalListSortingStrategy}>
                    <div className="flex flex-col">
                      {draft.stages.map((stage, index) => {
                        const range = dayRanges[index] ?? { start: index + 1, end: null };
                        return (
                          <SortableStageCard
                            key={stage.id}
                            stage={stage}
                            isFirst={index === 0}
                            isLast={index === draft.stages.length - 1}
                            dayStart={range.start}
                            dayEnd={range.end}
                            onEdit={() => setStageEditor({ mode: "edit", stageId: stage.id })}
                            onDelete={() => setPendingDeleteStageId(stage.id)}
                            onAddTask={() => handleAddTask(stage.id)}
                            onEditTask={(taskId) =>
                              setTaskEditor({ mode: "edit", stageId: stage.id, taskId })
                            }
                            onDeleteTask={(taskId) =>
                              setPendingDeleteTask({ stageId: stage.id, taskId })
                            }
                            onReorderTasks={handleReorderTasks(stage.id)}
                          />
                        );
                      })}
                    </div>
                  </SortableContext>
                </DndContext>
              ) : (
                <p className="py-6 text-sm text-muted-foreground">
                  No stages yet — click{" "}
                  <span className="font-medium text-foreground">Add stage</span> to build the first
                  checkpoint.
                </p>
              )}
            </section>
          </div>
        )}
      </div>

      <StageEditorPanel
        open={editingStage !== null}
        stage={editingStage}
        onClose={() => setStageEditor(null)}
        onSave={handleSaveStage}
      />

      <TaskEditorPanel
        open={editingTaskDraft !== null}
        task={editingTaskDraft}
        onClose={() => setTaskEditor(null)}
        onSave={handleSaveTask}
      />

      <ConfirmDialog
        open={pendingDeleteStage !== null}
        onOpenChange={(o) => (!o ? setPendingDeleteStageId(null) : undefined)}
        title="Delete this stage?"
        description={
          <>
            {pendingDeleteStage?.title || "This stage"} and its tasks will be removed from the
            template. Takes effect when you save.
          </>
        }
        confirmLabel="Delete"
        onConfirm={handleConfirmDeleteStage}
      />

      <ConfirmDialog
        open={pendingDeleteTask !== null}
        onOpenChange={(o) => (!o ? setPendingDeleteTask(null) : undefined)}
        title="Delete this task?"
        description={
          <>
            {pendingDeleteTaskDraft?.title || "This task"} will be removed. Takes effect when you
            save.
          </>
        }
        confirmLabel="Delete"
        onConfirm={handleConfirmDeleteTask}
      />
    </div>
  );
}

export default OnboardingTemplateBuilder;
