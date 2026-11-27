/**
 * Client-side draft model for the offboarding-template builder. Stages and
 * tasks carry a stable local `id` (server uuid or generated) so dnd-kit can
 * key/reorder them; on save we diff `draft` vs `baseline` and emit the minimal
 * sequence of REST calls.
 *
 * Different from PTI (which has a single bulk-PATCH endpoint): offboarding
 * exposes per-stage and per-task endpoints, so the SAFE diff is a real
 * requirement here, not just an optimisation.
 */
import type {
  OffboardingTaskOwner,
  OffboardingTemplateCreate,
  OffboardingTemplateRead,
  OffboardingTemplateStageCreate,
  OffboardingTemplateStageRead,
  OffboardingTemplateStageUpdate,
  OffboardingTemplateTaskCreate,
  OffboardingTemplateTaskRead,
  OffboardingTemplateTaskUpdate,
  OffboardingTemplateUpdate,
} from "./types";
import { OffboardingTaskOwner as TaskOwner } from "./types";
import { toTaskKind, type TaskKind } from "./labels";

export interface DraftTask {
  id: string;
  uuid: string | null;
  title: string;
  description: string;
  instructions: string;
  is_required: boolean;
  requires_document_upload: boolean;
  requires_approval: boolean;
  requires_scheduling: boolean;
  task_owner: OffboardingTaskOwner;
  kind: TaskKind;
  default_assignee_user_uuid: string | null;
  estimated_duration_hours: number | null;
  due_days_from_stage_entry: number | null;
}

export interface DraftStage {
  id: string;
  uuid: string | null;
  title: string;
  description: string;
  is_final: boolean;
  expected_duration_days: number | null;
  auto_progress_on_completion: boolean;
  notify_on_entry: boolean;
  tasks: DraftTask[];
}

export interface DraftTemplate {
  name: string;
  description: string;
  is_active: boolean;
  is_default: boolean;
  stages: DraftStage[];
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `draft-${Math.random().toString(36).slice(2)}-${Date.now()}`;
}

export function emptyDraftTemplate(): DraftTemplate {
  return {
    name: "",
    description: "",
    is_active: true,
    is_default: false,
    stages: [],
  };
}

export function emptyDraftStage(): DraftStage {
  return {
    id: newId(),
    uuid: null,
    title: "",
    description: "",
    is_final: false,
    expected_duration_days: null,
    auto_progress_on_completion: false,
    notify_on_entry: false,
    tasks: [],
  };
}

export function emptyDraftTask(): DraftTask {
  return {
    id: newId(),
    uuid: null,
    title: "",
    description: "",
    instructions: "",
    is_required: true,
    requires_document_upload: false,
    requires_approval: false,
    requires_scheduling: false,
    task_owner: TaskOwner.departing_driver,
    kind: "general",
    default_assignee_user_uuid: null,
    estimated_duration_hours: null,
    due_days_from_stage_entry: null,
  };
}

// ---------- server → draft ----------

function taskReadToDraft(task: OffboardingTemplateTaskRead): DraftTask {
  return {
    id: task.uuid,
    uuid: task.uuid,
    title: task.title,
    description: task.description ?? "",
    instructions: task.instructions ?? "",
    is_required: task.is_required,
    requires_document_upload: task.requires_document_upload,
    requires_approval: task.requires_approval,
    requires_scheduling: task.requires_scheduling,
    task_owner: task.task_owner,
    kind: toTaskKind(task.kind),
    default_assignee_user_uuid: task.default_assignee?.uuid ?? null,
    estimated_duration_hours: task.estimated_duration_hours ?? null,
    due_days_from_stage_entry: task.due_days_from_stage_entry ?? null,
  };
}

function stageReadToDraft(stage: OffboardingTemplateStageRead): DraftStage {
  const tasks = [...(stage.tasks ?? [])]
    .sort((a, b) => a.sequence - b.sequence)
    .map(taskReadToDraft);
  return {
    id: stage.uuid,
    uuid: stage.uuid,
    title: stage.title,
    description: stage.description ?? "",
    is_final: stage.is_final,
    expected_duration_days: stage.expected_duration_days ?? null,
    auto_progress_on_completion: stage.auto_progress_on_completion,
    notify_on_entry: stage.notify_on_entry,
    tasks,
  };
}

export function templateToDraft(template: OffboardingTemplateRead): DraftTemplate {
  const stages = [...(template.stages ?? [])]
    .sort((a, b) => a.sequence - b.sequence)
    .map(stageReadToDraft);
  return {
    name: template.name,
    description: template.description ?? "",
    is_active: template.is_active,
    is_default: template.is_default,
    stages,
  };
}

// ---------- draft → POST payload (create whole template at once) ----------

function draftTaskToCreate(task: DraftTask, sequence: number): OffboardingTemplateTaskCreate {
  return {
    title: task.title.trim(),
    description: task.description.trim() || null,
    instructions: task.instructions.trim() || null,
    is_required: task.is_required,
    requires_document_upload: task.requires_document_upload,
    requires_approval: task.requires_approval,
    requires_scheduling: task.requires_scheduling,
    task_owner: task.task_owner,
    kind: task.kind,
    default_assignee_user_uuid:
      task.task_owner === TaskOwner.custom ? task.default_assignee_user_uuid : null,
    estimated_duration_hours: task.estimated_duration_hours,
    due_days_from_stage_entry: task.due_days_from_stage_entry,
    sequence,
  };
}

function draftStageToCreate(stage: DraftStage, sequence: number): OffboardingTemplateStageCreate {
  return {
    title: stage.title.trim(),
    description: stage.description.trim() || null,
    sequence,
    is_final: stage.is_final,
    expected_duration_days: stage.expected_duration_days,
    auto_progress_on_completion: stage.auto_progress_on_completion,
    notify_on_entry: stage.notify_on_entry,
    tasks: stage.tasks.map((t, i) => draftTaskToCreate(t, i)),
  };
}

export function draftToCreate(draft: DraftTemplate): OffboardingTemplateCreate {
  return {
    name: draft.name.trim(),
    description: draft.description.trim() || null,
    is_default: draft.is_default,
    is_active: draft.is_active,
    stages: draft.stages.map((s, i) => draftStageToCreate(s, i)),
  };
}

// ---------- diff for edit-mode (returns minimal change set) ----------

export interface TemplateMetaPatch {
  data: OffboardingTemplateUpdate;
}

export interface StageDiff {
  removed: string[]; // stage uuids to DELETE
  created: { stage: OffboardingTemplateStageCreate; localId: string }[]; // POST /templates/{uuid}/stages
  updated: { uuid: string; data: OffboardingTemplateStageUpdate }[]; // PATCH /stages/{uuid}
}

export interface TaskDiff {
  removed: string[]; // task uuids to DELETE
  created: { stageUuid: string; data: OffboardingTemplateTaskCreate }[]; // POST /stages/{stageUuid}/tasks
  updated: { uuid: string; data: OffboardingTemplateTaskUpdate }[]; // PATCH /tasks/{uuid}
}

function templateMetaChanged(a: DraftTemplate, b: DraftTemplate): boolean {
  return (
    a.name.trim() !== b.name.trim() ||
    a.description.trim() !== b.description.trim() ||
    a.is_active !== b.is_active ||
    a.is_default !== b.is_default
  );
}

export function buildTemplateMetaPatch(
  draft: DraftTemplate,
  baseline: DraftTemplate,
): TemplateMetaPatch | null {
  if (!templateMetaChanged(draft, baseline)) return null;
  return {
    data: {
      name: draft.name.trim(),
      description: draft.description.trim() || null,
      is_active: draft.is_active,
      is_default: draft.is_default,
    },
  };
}

export function buildStageDiff(draft: DraftTemplate, baseline: DraftTemplate): StageDiff {
  const baselineByUuid = new Map<string, { stage: DraftStage; index: number }>();
  baseline.stages.forEach((s, idx) => {
    if (s.uuid) baselineByUuid.set(s.uuid, { stage: s, index: idx });
  });

  const draftUuids = new Set(
    draft.stages.filter((s) => s.uuid !== null).map((s) => s.uuid as string),
  );

  const removed: string[] = [];
  for (const [uuid] of baselineByUuid) {
    if (!draftUuids.has(uuid)) removed.push(uuid);
  }

  const created: StageDiff["created"] = [];
  const updated: StageDiff["updated"] = [];

  draft.stages.forEach((stage, sequence) => {
    if (stage.uuid === null) {
      created.push({ stage: draftStageToCreate(stage, sequence), localId: stage.id });
      return;
    }
    const base = baselineByUuid.get(stage.uuid);
    if (!base) {
      // Server uuid we don't recognise — treat as a create (no tasks; tasks
      // will be picked up by the task diff once the stage exists).
      created.push({ stage: draftStageToCreate(stage, sequence), localId: stage.id });
      return;
    }
    const patch: OffboardingTemplateStageUpdate = {};
    if (stage.title.trim() !== base.stage.title.trim()) patch.title = stage.title.trim();
    const draftDescription = stage.description.trim() || null;
    const baseDescription = base.stage.description.trim() || null;
    if (draftDescription !== baseDescription) patch.description = draftDescription;
    if (stage.is_final !== base.stage.is_final) patch.is_final = stage.is_final;
    if (stage.expected_duration_days !== base.stage.expected_duration_days)
      patch.expected_duration_days = stage.expected_duration_days;
    if (stage.auto_progress_on_completion !== base.stage.auto_progress_on_completion)
      patch.auto_progress_on_completion = stage.auto_progress_on_completion;
    if (stage.notify_on_entry !== base.stage.notify_on_entry)
      patch.notify_on_entry = stage.notify_on_entry;
    if (sequence !== base.index) patch.sequence = sequence;
    if (Object.keys(patch).length > 0) {
      updated.push({ uuid: stage.uuid, data: patch });
    }
  });

  return { removed, created, updated };
}

function taskUpdatePayload(
  draft: DraftTask,
  baseline: DraftTask,
  sequence: number,
  baselineSequence: number,
): OffboardingTemplateTaskUpdate | null {
  const patch: OffboardingTemplateTaskUpdate = {};
  if (draft.title.trim() !== baseline.title.trim()) patch.title = draft.title.trim();
  const draftDescription = draft.description.trim() || null;
  const baseDescription = baseline.description.trim() || null;
  if (draftDescription !== baseDescription) patch.description = draftDescription;
  const draftInstructions = draft.instructions.trim() || null;
  const baseInstructions = baseline.instructions.trim() || null;
  if (draftInstructions !== baseInstructions) patch.instructions = draftInstructions;
  if (draft.is_required !== baseline.is_required) patch.is_required = draft.is_required;
  if (draft.requires_document_upload !== baseline.requires_document_upload)
    patch.requires_document_upload = draft.requires_document_upload;
  if (draft.requires_approval !== baseline.requires_approval)
    patch.requires_approval = draft.requires_approval;
  if (draft.requires_scheduling !== baseline.requires_scheduling)
    patch.requires_scheduling = draft.requires_scheduling;
  if (draft.task_owner !== baseline.task_owner) patch.task_owner = draft.task_owner;
  if (draft.kind !== baseline.kind) patch.kind = draft.kind;
  const draftAssignee =
    draft.task_owner === TaskOwner.custom ? draft.default_assignee_user_uuid : null;
  const baseAssignee =
    baseline.task_owner === TaskOwner.custom ? baseline.default_assignee_user_uuid : null;
  if (draftAssignee !== baseAssignee) patch.default_assignee_user_uuid = draftAssignee;
  if (draft.estimated_duration_hours !== baseline.estimated_duration_hours)
    patch.estimated_duration_hours = draft.estimated_duration_hours;
  if (draft.due_days_from_stage_entry !== baseline.due_days_from_stage_entry)
    patch.due_days_from_stage_entry = draft.due_days_from_stage_entry;
  if (sequence !== baselineSequence) patch.sequence = sequence;
  return Object.keys(patch).length > 0 ? patch : null;
}

/**
 * Compute task diff for existing (uuid-bearing) stages only. New stages carry
 * their tasks inline through the stage-create payload, so we don't need a
 * second round-trip for them.
 */
export function buildTaskDiff(draft: DraftTemplate, baseline: DraftTemplate): TaskDiff {
  const baselineStagesByUuid = new Map(
    baseline.stages.filter((s) => s.uuid !== null).map((s) => [s.uuid as string, s]),
  );

  const removed: string[] = [];
  const created: TaskDiff["created"] = [];
  const updated: TaskDiff["updated"] = [];

  for (const stage of draft.stages) {
    // Tasks for freshly-created stages are sent in the stage-create payload —
    // skip them here.
    if (stage.uuid === null) continue;
    const stageUuid = stage.uuid;
    const baselineStage = baselineStagesByUuid.get(stageUuid);
    const baselineTasksByUuid = new Map<string, { task: DraftTask; index: number }>();
    baselineStage?.tasks.forEach((t, idx) => {
      if (t.uuid) baselineTasksByUuid.set(t.uuid, { task: t, index: idx });
    });

    const draftTaskUuids = new Set(
      stage.tasks.filter((t) => t.uuid !== null).map((t) => t.uuid as string),
    );

    for (const [uuid] of baselineTasksByUuid) {
      if (!draftTaskUuids.has(uuid)) removed.push(uuid);
    }

    stage.tasks.forEach((task, sequence) => {
      if (task.uuid === null) {
        created.push({ stageUuid, data: draftTaskToCreate(task, sequence) });
        return;
      }
      const base = baselineTasksByUuid.get(task.uuid);
      if (!base) {
        created.push({ stageUuid, data: draftTaskToCreate(task, sequence) });
        return;
      }
      const patch = taskUpdatePayload(task, base.task, sequence, base.index);
      if (patch) updated.push({ uuid: task.uuid, data: patch });
    });
  }

  return { removed, created, updated };
}

// ---------- equality (for dirty flag) ----------

function serializeDraft(draft: DraftTemplate): string {
  return JSON.stringify({
    name: draft.name.trim(),
    description: draft.description.trim(),
    is_active: draft.is_active,
    is_default: draft.is_default,
    stages: draft.stages.map((s) => ({
      title: s.title.trim(),
      description: s.description.trim(),
      is_final: s.is_final,
      expected_duration_days: s.expected_duration_days,
      auto_progress_on_completion: s.auto_progress_on_completion,
      notify_on_entry: s.notify_on_entry,
      tasks: s.tasks.map((t) => ({
        title: t.title.trim(),
        description: t.description.trim(),
        instructions: t.instructions.trim(),
        is_required: t.is_required,
        requires_document_upload: t.requires_document_upload,
        requires_approval: t.requires_approval,
        requires_scheduling: t.requires_scheduling,
        task_owner: t.task_owner,
        kind: t.kind,
        default_assignee_user_uuid:
          t.task_owner === TaskOwner.custom ? t.default_assignee_user_uuid : null,
        estimated_duration_hours: t.estimated_duration_hours,
        due_days_from_stage_entry: t.due_days_from_stage_entry,
      })),
    })),
  });
}

export function draftsEqual(a: DraftTemplate, b: DraftTemplate): boolean {
  return serializeDraft(a) === serializeDraft(b);
}
