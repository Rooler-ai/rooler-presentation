import { z } from "zod";

/** The agent picker's value for the built-in Rooler assistant (`agent_uuid: null` on the wire). */
export const COLUMN_AGENT_ASSISTANT = "assistant";

/** What the agent may do on its own: `review` = every change waits for a person. */
export const COLUMN_AGENT_CHANGE_POLICIES = ["review", "auto_allowed"] as const;
export type ColumnAgentChangePolicy = (typeof COLUMN_AGENT_CHANGE_POLICIES)[number];

/** A card may sit in a column at most this long before the idle trigger is pointless (30 days). */
export const COLUMN_AGENT_MAX_IDLE_HOURS = 720;

/** "4", "1.5" → hours; anything else → NaN. */
export const parseIdleHours = (raw: string): number => {
  const trimmed = raw.trim();
  return /^\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : Number.NaN;
};

/**
 * A task-board column's AI agent (`PATCH /task-board/columns/{uuid}` → `agent`):
 * which agent, when it runs (a card lands here / a card sits here for N hours),
 * what it is told, which tool areas it may use and whether it may change things
 * on its own. Off = `agent: null`, which removes the column's triggers.
 */
export const taskColumnAgentFormSchema = z
  .object({
    enabled: z.boolean(),
    /** `COLUMN_AGENT_ASSISTANT` or a custom agent's uuid. */
    agent: z.string().min(1, "Pick an agent"),
    on_entered: z.boolean(),
    on_idle: z.boolean(),
    /** Text in the field; read with `parseIdleHours`. */
    idle_hours: z.string(),
    instructions: z.string().trim().max(4000, "Max 4000 characters"),
    tool_areas: z.array(z.string()),
    change_policy: z.enum(COLUMN_AGENT_CHANGE_POLICIES, { message: "Pick what it may do" }),
  })
  .superRefine((values, ctx) => {
    if (!values.enabled) return;
    if (!values.on_entered && !values.on_idle) {
      ctx.addIssue({
        code: "custom",
        path: ["on_entered"],
        message: "Pick when the agent runs",
      });
    }
    if (values.on_idle) {
      const hours = parseIdleHours(values.idle_hours);
      if (!(hours > 0) || hours > COLUMN_AGENT_MAX_IDLE_HOURS) {
        ctx.addIssue({
          code: "custom",
          path: ["idle_hours"],
          message: `Hours between 0 and ${COLUMN_AGENT_MAX_IDLE_HOURS}`,
        });
      }
    }
  });

export type TaskColumnAgentFormValues = z.infer<typeof taskColumnAgentFormSchema>;
