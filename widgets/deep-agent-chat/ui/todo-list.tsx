"use client";

import { Check, Circle, LoaderCircle } from "lucide-react";
import type { DeepAgentTodo } from "@/features/deep-agent";
import { cn } from "@/shared/lib/cn";

/**
 * The agent's plan for a multi-step reply (`ai.todos` / `write_todos`), above the
 * reply's text: done lines checked and struck through, the current one spinning.
 */
export function TodoList({ todos, live = false }: { todos: DeepAgentTodo[]; live?: boolean }) {
  if (todos.length === 0) return null;
  const done = todos.filter((todo) => todo.status === "completed").length;
  return (
    <div className="w-full rounded-[14px] border border-line bg-surface-secondary px-3 py-2.5">
      <p className="text-xs font-medium text-label-secondary">
        Tasks · {done} of {todos.length}
      </p>
      <ul className="mt-1.5 flex flex-col gap-1">
        {todos.map((todo, index) => {
          const completed = todo.status === "completed";
          const current = todo.status === "in_progress";
          return (
            <li key={`${index}-${todo.content}`} className="flex items-start gap-2 text-sm/5">
              <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
                {completed ? (
                  <Check className="size-4 text-accent-green" />
                ) : current ? (
                  <LoaderCircle className={cn("size-4 text-primary", live && "animate-spin")} />
                ) : (
                  <Circle className="size-3.5 text-label-tertiary" />
                )}
              </span>
              <span
                className={cn(
                  completed ? "text-label-tertiary line-through" : "text-label",
                  current && "font-medium",
                )}
              >
                {todo.content}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
