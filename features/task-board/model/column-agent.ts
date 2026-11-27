import type {
  ColumnAgentRead,
  TaskColumnRead,
  TaskColumnUpdateAgent,
} from "@/shared/api/generated/models";
import {
  COLUMN_AGENT_ASSISTANT,
  COLUMN_AGENT_CHANGE_POLICIES,
  TASK_COLUMN_CATEGORIES,
  parseIdleHours,
  type ColumnAgentChangePolicy,
  type TaskColumnAgentFormValues,
  type TaskColumnCategory,
} from "@/shared/schemas";

/** A column's category — a row without one falls back to `is_done`. */
export function columnCategory(
  column: Pick<TaskColumnRead, "category" | "is_done">,
): TaskColumnCategory {
  const category = column.category as TaskColumnCategory | undefined;
  if (category && TASK_COLUMN_CATEGORIES.includes(category)) return category;
  return column.is_done ? "done" : "todo";
}

export const COLUMN_CATEGORY_LABEL: Record<TaskColumnCategory, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

/** The idle trigger a new agent starts with — one day. */
const DEFAULT_IDLE_HOURS = "24";

const isChangePolicy = (value: unknown): value is ColumnAgentChangePolicy =>
  COLUMN_AGENT_CHANGE_POLICIES.includes(value as ColumnAgentChangePolicy);

/** Minutes → the hours field's text (90 → "1.5"). */
const hoursText = (minutes: number | null | undefined): string =>
  minutes && minutes > 0 ? String(Math.round((minutes / 60) * 100) / 100) : DEFAULT_IDLE_HOURS;

/** The agent dialog's starting values: the column's agent, or a new one (off, the assistant, review). */
export function columnAgentFormValues(
  agent: ColumnAgentRead | null | undefined,
): TaskColumnAgentFormValues {
  const on = agent?.on ?? [];
  return {
    enabled: Boolean(agent),
    agent: agent?.agent_uuid ?? COLUMN_AGENT_ASSISTANT,
    // A new agent runs when a card lands here unless told otherwise.
    on_entered: agent ? on.includes("entered") : true,
    on_idle: on.includes("idle"),
    idle_hours: hoursText(agent?.idle_minutes),
    instructions: agent?.instructions ?? "",
    tool_areas: agent?.tool_areas ?? [],
    change_policy: isChangePolicy(agent?.change_policy) ? agent.change_policy : "review",
  };
}

/** The dialog's values as `TaskColumnUpdate.agent` — `null` (off) removes the column's triggers. */
export function columnAgentPayload(values: TaskColumnAgentFormValues): TaskColumnUpdateAgent {
  if (!values.enabled) return null;
  const on = [...(values.on_entered ? ["entered"] : []), ...(values.on_idle ? ["idle"] : [])];
  return {
    agent_uuid: values.agent === COLUMN_AGENT_ASSISTANT ? null : values.agent,
    on,
    idle_minutes: values.on_idle ? Math.round(parseIdleHours(values.idle_hours) * 60) : null,
    instructions: values.instructions.trim() || null,
    tool_areas: values.tool_areas,
    change_policy: values.change_policy,
  };
}
