/**
 * Typed tasks (`GET /tasks/types`): every type's states, their categories and
 * colours, and the named transitions between them. Nothing here hard-codes a
 * state, a label or a colour — the registry answers all of it. Today only
 * `inspection` and `compliance` are typed; everything else is `general` and
 * drags freely, as before.
 */
import type {
  StateSpecRead,
  TaskRead,
  TaskTypeRead,
  TransitionRead,
} from "@/shared/api/generated/models";

/** `GET /tasks/types` — keyed by the type's own key. */
export type TaskTypes = Readonly<Record<string, TaskTypeRead>>;

/** The untyped task: no states of its own, its column is its status. */
export const GENERAL_TASK_TYPE = "general";

/** The category a closing transition lands in. */
export const DONE_CATEGORY = "done";

/** Transition `from` values that mean "from any state" (the API sends `null`; `*` is tolerated). */
const ANY_STATE = "*";

type TypedTaskFields = Pick<TaskRead, "type" | "state">;

/** A task with states of its own — anything but `general`. */
export const isTypedTask = (task: Pick<TaskRead, "type">): boolean =>
  Boolean(task.type) && task.type !== GENERAL_TASK_TYPE;

/** One state of one type, or `undefined` when the registry has no such state (yet). */
export function stateSpec(
  types: TaskTypes | undefined,
  type: string | null | undefined,
  state: string | null | undefined,
): StateSpecRead | undefined {
  if (!types || !type || !state) return undefined;
  return types[type]?.states.find((spec) => spec.key === state);
}

/** Whether `transition` may run from `state`: `from` absent, empty or `*` means any. */
const leavesFrom = (transition: TransitionRead, state: string | null | undefined): boolean => {
  const from = transition.from;
  if (!from || from.length === 0 || from.includes(ANY_STATE)) return true;
  return state ? from.includes(state) : false;
};

/**
 * The transitions the task can run now: those leaving its current state (or
 * any state), never one into the state it already holds.
 */
export function transitionsFrom(
  types: TaskTypes | undefined,
  task: TypedTaskFields,
): TransitionRead[] {
  if (!types || !isTypedTask(task)) return [];
  const type = types[task.type];
  if (!type) return [];
  return type.transitions.filter(
    (transition) => transition.to !== task.state && leavesFrom(transition, task.state),
  );
}

/** The category a transition lands in (its target state's), or `undefined` for an unknown state. */
export const transitionCategory = (
  types: TaskTypes | undefined,
  type: string,
  transition: Pick<TransitionRead, "to">,
): string | undefined => stateSpec(types, type, transition.to)?.category;

/** The transitions from the task's current state into `category`. */
export function transitionsInto(
  types: TaskTypes | undefined,
  task: TypedTaskFields,
  category: string,
): TransitionRead[] {
  return transitionsFrom(types, task).filter(
    (transition) => transitionCategory(types, task.type, transition) === category,
  );
}

/**
 * The one transition into `category` — what a drop into a column of that
 * category runs — or `undefined` when there is none or several (the backend
 * then answers the move with a 422 naming the problem).
 */
export function transitionInto(
  types: TaskTypes | undefined,
  task: TypedTaskFields,
  category: string,
): TransitionRead | undefined {
  const candidates = transitionsInto(types, task, category);
  return candidates.length === 1 ? candidates[0] : undefined;
}

/**
 * What a person may close the task with: the transitions into a done state.
 * The system closes a typed task on its own once its problem is resolved; a
 * person closes one only through these (each usually asks for a reason).
 */
export const closingTransitionsFrom = (
  types: TaskTypes | undefined,
  task: TypedTaskFields,
): TransitionRead[] => transitionsInto(types, task, DONE_CATEGORY);

/** The transition that reaches `toState` from the task's current state. */
export const transitionTo = (
  types: TaskTypes | undefined,
  task: TypedTaskFields,
  toState: string,
): TransitionRead | undefined =>
  transitionsFrom(types, task).find((transition) => transition.to === toState);
