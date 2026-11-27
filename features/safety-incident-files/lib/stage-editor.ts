import type { MatterStageIn, WorkflowTemplateRead } from "@/shared/api/generated/models";

/** One row of the "Add a matter" stage editor. `stageKey` null = a stage the user added. */
export interface EditableStage {
  id: string;
  name: string;
  stageKey: string | null;
  notApplicable: boolean;
  /** The template stage's condition (`WorkflowStageRead.when`); absent / null = always applies. */
  when?: StageCondition | null;
  /** The user pressed "Not applicable" / "Use it": the condition no longer moves it. */
  manual?: boolean;
}

/** A stored stage condition (handoff 45): `{fact: value}`, `{"not": condition}`. */
export type StageCondition = { [key: string]: unknown };

/**
 * What a stage's `when` is checked against. `null` (or a fact left out) =
 * not known in the dialog.
 */
export interface StageFacts {
  direction?: "against_us" | "recovery" | "own" | null;
  /** Driver injury: the hurt driver is an employee. */
  employee?: boolean | null;
  /** Cargo: the claim is above the deductible. */
  above_deductible?: boolean | null;
}

type Truth = true | false | "unknown";

const and = (parts: readonly Truth[]): Truth =>
  parts.includes(false) ? false : parts.includes("unknown") ? "unknown" : true;

/** One `fact: expected` pair: a list = one of, anything else = equal to. */
const checkPair = (actual: unknown, expected: unknown): Truth => {
  // An unknown fact can't fail a condition (see `stageApplies`).
  if (actual === null || actual === undefined) return "unknown";
  return Array.isArray(expected) ? expected.includes(actual) : actual === expected;
};

const evaluate = (condition: unknown, facts: StageFacts): Truth => {
  if (typeof condition !== "object" || condition === null || Array.isArray(condition)) return true;
  return and(
    Object.entries(condition).map(([key, expected]): Truth => {
      if (key === "not") {
        const inner = evaluate(expected, facts);
        return inner === "unknown" ? "unknown" : !inner;
      }
      return checkPair((facts as Record<string, unknown>)[key], expected);
    }),
  );
};

/**
 * Whether a template stage applies to the matter being added (handoff 45):
 * every `fact: value` pair must hold, a list value means one of, `{"not": c}`
 * negates. `null` / `{}` = always applies.
 *
 * Three-valued on purpose: a fact the dialog doesn't know (`null` — e.g.
 * whether the hurt driver is an employee) makes its pair unknown, `not` of
 * unknown stays unknown, and a stage is struck only when its condition
 * definitely fails. An unknown never hides a stage: the backend applies the
 * condition itself on `POST …/matters` once it knows the facts, and a stage
 * can still be skipped later from the claim.
 */
export const stageApplies = (when: unknown, facts: StageFacts): boolean =>
  evaluate(when, facts) !== false;

const asCondition = (when: unknown): StageCondition | null =>
  typeof when === "object" && when !== null && !Array.isArray(when)
    ? (when as StageCondition)
    : null;

let nextId = 0;
const newId = () => `stage-${++nextId}`;

/**
 * The template's suggested stages, ready to edit ("Closed" is never one of
 * them). With `facts`, a stage whose `when` doesn't apply starts not applicable.
 */
export const stagesFromTemplate = (
  template: WorkflowTemplateRead | null | undefined,
  facts?: StageFacts,
): EditableStage[] =>
  (template?.stages ?? []).map((stage) => {
    const when = asCondition(stage.when);
    return {
      id: newId(),
      name: stage.name,
      stageKey: stage.stage_key,
      notApplicable: facts && when ? !stageApplies(when, facts) : false,
      when,
    };
  });

/**
 * The facts changed (the "Who pays" answer): each template stage with a
 * condition is marked not applicable or brought back to match — except one the
 * user toggled by hand, and a stage the user added. The same array when
 * nothing moves.
 */
export const reapplyWhen = (stages: EditableStage[], facts: StageFacts): EditableStage[] => {
  let moved = false;
  const next = stages.map((stage) => {
    if (stage.manual || stage.stageKey === null || !stage.when) return stage;
    const notApplicable = !stageApplies(stage.when, facts);
    if (notApplicable === stage.notApplicable) return stage;
    moved = true;
    return { ...stage, notApplicable };
  });
  return moved ? next : stages;
};

export const customStage = (name: string): EditableStage => ({
  id: newId(),
  name,
  stageKey: null,
  notApplicable: false,
});

/** The kind is created with stages: a template that suggests some, never the preventability review. */
export const templateHasStages = (template: WorkflowTemplateRead | null | undefined): boolean =>
  Boolean(template && template.kind !== "preventability" && template.stages?.length);

/**
 * A row's × / ✓ (Figma 6184:100187): a template stage is struck through (kept
 * in the history as not applicable) or brought back; a stage the user added
 * goes away.
 */
export const dropStage = (stages: readonly EditableStage[], id: string): EditableStage[] =>
  stages.flatMap((stage) => {
    if (stage.id !== id) return [stage];
    if (stage.stageKey === null) return [];
    return [{ ...stage, notApplicable: !stage.notApplicable, manual: true }];
  });

/**
 * Row numbers over the usable stages only: a stage marked not applicable gets
 * null (drawn as "—"). The fixed "Closed" row is `closedNumber`.
 */
export const numberStages = (
  stages: readonly EditableStage[],
): { numbers: (number | null)[]; closedNumber: number } => {
  let n = 0;
  const numbers = stages.map((stage) => (stage.notApplicable ? null : ++n));
  return { numbers, closedNumber: n + 1 };
};

/** The backend's 422 order, checked on the client first. */
export const validateStages = (stages: readonly EditableStage[]): string | null => {
  if (stages.some((stage) => !stage.name.trim())) return "Give every stage a name.";
  if (!stages.some((stage) => !stage.notApplicable))
    return "Keep at least one stage before Closed.";
  return null;
};

/** Editor rows → `MatterCreate.stages` (the template's key kept on kept stages so their tasks carry over). */
export const toMatterStages = (stages: readonly EditableStage[]): MatterStageIn[] =>
  stages.map((stage) => ({
    name: stage.name.trim(),
    stage_key: stage.stageKey,
    not_applicable: stage.notApplicable,
  }));
