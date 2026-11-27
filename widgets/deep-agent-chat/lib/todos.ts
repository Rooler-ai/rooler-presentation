import type { DeepAgentTodo } from "@/features/deep-agent";

/** The tool behind the task list — shown as the checklist, never as a tool card. */
export const WRITE_TODOS_TOOL = "write_todos";

/** `write_todos`'s `args.todos` (the saved form of the list), read defensively. */
export function todosFromArgs(args: unknown): DeepAgentTodo[] | null {
  const raw = (args as { todos?: unknown } | null | undefined)?.todos;
  if (!Array.isArray(raw)) return null;
  return raw.flatMap((item) => {
    const todo = item as { content?: unknown; status?: unknown } | null;
    return typeof todo?.content === "string"
      ? [
          {
            content: todo.content,
            status: typeof todo.status === "string" ? todo.status : "pending",
          },
        ]
      : [];
  });
}

/** The latest list among a reply's calls (each `write_todos` replaces the one before). */
export function latestTodos(calls: { name: string; args: unknown }[]): DeepAgentTodo[] | null {
  for (let i = calls.length - 1; i >= 0; i -= 1) {
    const call = calls[i];
    if (call?.name !== WRITE_TODOS_TOOL) continue;
    const todos = todosFromArgs(call.args);
    if (todos) return todos;
  }
  return null;
}
