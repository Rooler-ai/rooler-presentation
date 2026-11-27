import { z } from "zod";

import type {
  WorkflowStageInStageKey,
  WorkflowTaskInKind,
  WorkflowTemplateIn,
  WorkflowTemplateRead,
} from "@/shared/api/generated/models";

/** The kinds a company can edit (`PUT /claims/workflow-templates/{kind}`). */
export const EDITABLE_TEMPLATE_KINDS = [
  "auto_liability",
  "physical_damage",
  "cargo",
  "driver_injury",
] as const;
export type EditableTemplateKind = (typeof EDITABLE_TEMPLATE_KINDS)[number];

export const isEditableTemplateKind = (kind: string): kind is EditableTemplateKind =>
  (EDITABLE_TEMPLATE_KINDS as readonly string[]).includes(kind);

/** `ClaimStageKey` order before Closed — keys never go backwards. */
export const STAGE_KEYS = [
  "new",
  "under_review",
  "submitted_to_carrier",
  "investigation",
  "negotiation",
  "litigation",
  "settlement",
] as const;
export type StageKey = (typeof STAGE_KEYS)[number];

export const STAGE_KEY_LABELS: Record<StageKey, string> = {
  new: "New",
  under_review: "Under review",
  submitted_to_carrier: "Submitted to carrier",
  investigation: "Investigation",
  negotiation: "Negotiation",
  litigation: "Litigation",
  settlement: "Settlement",
};

export const TASK_KINDS = [
  "generic",
  "payment_out",
  "payment_in",
  "driver_charge",
  "outcome",
] as const satisfies readonly WorkflowTaskInKind[];
export type TaskKind = (typeof TASK_KINDS)[number];

export const TASK_KIND_LABELS: Record<TaskKind, string> = {
  generic: "Generic",
  payment_out: "Payment out",
  payment_in: "Payment in",
  driver_charge: "Driver charge",
  outcome: "Outcome",
};

export const STAGE_NAME_MAX = 100;
export const TASK_TITLE_MAX = 255;

/** The backend's 422 sentences (`validate_template`), verbatim. */
export const TEMPLATE_ERRORS = {
  noStage: "Keep at least one stage before Closed.",
  stageName: "Give every stage a name.",
  closed: "Closed is always the last stage; don't add it.",
  unknownKey: (key: string) => `Unknown stage key '${key}'.`,
  backwards: "Stage keys can't go backwards (New → … → Settlement).",
  taskTitle: "Give every task a title.",
  unknownTaskKind: (kind: string) => `Unknown task kind '${kind}'.`,
  outcome:
    'Keep "Note the settlement outcome" in the last stage, or a claim could never record how it ended and close.',
} as const;

const taskSchema = z.object({
  title: z.string().max(TASK_TITLE_MAX),
  text: z.string(),
  kind: z.string(),
  optional: z.boolean(),
});

const stageSchema = z.object({
  name: z.string().max(STAGE_NAME_MAX),
  /** The template's key on a kept stage; on a new one, the picked key or null (= the stage before's). */
  stageKey: z.string().nullable(),
  /** Added in this dialog: its key is picked from a select instead of shown fixed. */
  isNew: z.boolean(),
  tasks: z.array(taskSchema),
});

const isStageKey = (key: string): key is StageKey =>
  (STAGE_KEYS as readonly string[]).includes(key);
const isTaskKind = (kind: string): kind is TaskKind =>
  (TASK_KINDS as readonly string[]).includes(kind);

/**
 * The edit form. One `superRefine` walks the stages in the backend's order and
 * reports only the first rule that fails, so the client and the server never
 * disagree on which sentence the user sees.
 */
export const templateFormSchema = z
  .object({
    label: z.string(),
    chip: z.string(),
    description: z.string(),
    /** "What Rooler adds", one line per row. */
    adds: z.string(),
    stages: z.array(stageSchema),
  })
  .superRefine((values, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message, path: ["stages"] });
    if (!values.stages.length) return fail(TEMPLATE_ERRORS.noStage);

    let rank = 0;
    let previous: string | null = null;
    for (const stage of values.stages) {
      const name = stage.name.trim();
      if (!name) return fail(TEMPLATE_ERRORS.stageName);
      const key: string = stage.stageKey || previous || "new";
      if (name.toLowerCase() === "closed" || key === "closed") return fail(TEMPLATE_ERRORS.closed);
      if (!isStageKey(key)) return fail(TEMPLATE_ERRORS.unknownKey(key));
      const index = STAGE_KEYS.indexOf(key);
      if (index < rank) return fail(TEMPLATE_ERRORS.backwards);
      rank = index;
      previous = key;
      for (const task of stage.tasks) {
        if (!task.title.trim()) return fail(TEMPLATE_ERRORS.taskTitle);
        const kind = task.kind || "generic";
        if (!isTaskKind(kind)) return fail(TEMPLATE_ERRORS.unknownTaskKind(kind));
      }
    }
    const last = values.stages[values.stages.length - 1];
    if (!last?.tasks.some((task) => task.kind === "outcome")) return fail(TEMPLATE_ERRORS.outcome);
  });

export type TemplateFormValues = z.infer<typeof templateFormSchema>;
export type TemplateStageValues = TemplateFormValues["stages"][number];
export type TemplateTaskValues = TemplateStageValues["tasks"][number];

/** The first sentence the backend would answer with, or null when the form would save. */
export const firstTemplateError = (values: TemplateFormValues): string | null => {
  const result = templateFormSchema.safeParse(values);
  return result.success ? null : (result.error.issues[0]?.message ?? null);
};

/** A read task (`{[key]: unknown}` in the generated model) narrowed, with the backend's defaults. */
export const taskFromRead = (raw: Record<string, unknown>): TemplateTaskValues => ({
  title: typeof raw.title === "string" ? raw.title : "",
  text: typeof raw.text === "string" ? raw.text : "",
  kind: typeof raw.kind === "string" && raw.kind ? raw.kind : "generic",
  optional: raw.optional === true,
});

export const emptyTask = (): TemplateTaskValues => ({
  title: "",
  text: "",
  kind: "generic",
  optional: false,
});

export const newStage = (): TemplateStageValues => ({
  name: "",
  stageKey: null,
  isNew: true,
  tasks: [],
});

/** The template as it reads now, ready to edit. */
export const templateFormDefaults = (template: WorkflowTemplateRead): TemplateFormValues => ({
  label: template.label ?? "",
  chip: template.chip ?? "",
  description: template.description ?? "",
  adds: (template.adds ?? []).join("\n"),
  stages: (template.stages ?? []).map((stage) => ({
    name: stage.name,
    stageKey: stage.stage_key,
    isNew: false,
    tasks: (stage.tasks ?? []).map(taskFromRead),
  })),
});

/** Each stage's key as the backend resolves it (null → the stage before's, `new` when first). */
export const resolvedStageKeys = (stages: readonly Pick<TemplateStageValues, "stageKey">[]) => {
  let previous = "new";
  return stages.map((stage) => (previous = stage.stageKey || previous));
};

/** The keys a new stage may pick: the stage before's resolved key and every later one, in order. */
export const stageKeyOptions = (
  stages: readonly Pick<TemplateStageValues, "stageKey">[],
  index: number,
): StageKey[] => {
  const before = index > 0 ? resolvedStageKeys(stages)[index - 1] : "new";
  const from = before && isStageKey(before) ? STAGE_KEYS.indexOf(before) : 0;
  return STAGE_KEYS.slice(from);
};

const splitLines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

const sameLines = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((line, i) => line === b[i]);

/** A text field: null when untouched or emptied (the backend keeps the current text), else the new text. */
const changedText = (value: string, current: string | null | undefined): string | null => {
  const next = value.trim();
  return !next || next === (current ?? "").trim() ? null : next;
};

/** The form → `PUT /claims/workflow-templates/{kind}` (the whole stage list; null keeps a text). */
export const toWorkflowTemplateIn = (
  values: TemplateFormValues,
  template: WorkflowTemplateRead,
): WorkflowTemplateIn => {
  const adds = splitLines(values.adds);
  return {
    stages: values.stages.map((stage) => ({
      name: stage.name.trim(),
      stage_key: (stage.stageKey || null) as WorkflowStageInStageKey,
      tasks: stage.tasks.map((task) => ({
        title: task.title.trim(),
        text: task.text.trim() || null,
        kind: task.kind as WorkflowTaskInKind,
        optional: task.optional,
      })),
    })),
    label: changedText(values.label, template.label),
    chip: changedText(values.chip, template.chip),
    description: changedText(values.description, template.description),
    adds: sameLines(adds, template.adds ?? []) ? null : adds,
  };
};
