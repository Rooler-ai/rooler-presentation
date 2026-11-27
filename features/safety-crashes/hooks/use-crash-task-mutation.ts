"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { taskBoardCreateTask } from "@/shared/api/generated/task-board/task-board";
import { useScopeKey } from "@/shared/tenancy";

import { crashKeys } from "../api/query-keys";

/**
 * The task board's cache root (`taskBoardKeys.all` in `features/task-board`,
 * its public cache contract) — a feature can't import another, so the crash
 * names the root to refresh the Tasks tab's board after it adds a card.
 */
const TASK_BOARD_ROOT = "task-board";

/** `TaskCreate.title` takes at most 255 characters. */
const TITLE_MAX = 255;

/** A check longer than a title fits is cut at a word, the whole sentence kept as the description. */
const cardOf = (text: string): { title: string; description: string | null } => {
  if (text.length <= TITLE_MAX) return { title: text, description: null };
  const cut = text.slice(0, TITLE_MAX - 1);
  const atWord = cut.lastIndexOf(" ");
  return { title: `${(atWord > 0 ? cut.slice(0, atWord) : cut).trimEnd()}…`, description: text };
};

/**
 * "Make it a task" on a Rooler check nobody owns yet (the crash's Tasks tab):
 * a task board card in the crash's company, linked to the crash
 * (`related = carrier_crashes`), titled with the check's words (a long one cut
 * to the title's 255 characters, whole in the description). The caller
 * picks the toast.
 */
export function useMakeCrashCheckTaskMutation(crashUuid: string, companyUuid: string | null) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["safety", "crashes", "check-task", crashUuid],
    mutationFn: (text: string) =>
      taskBoardCreateTask({
        ...cardOf(text),
        company_uuid: companyUuid,
        related: { owner_type: "carrier_crashes", owner_uuid: crashUuid },
      }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: crashKeys.tasks(scopeKey, crashUuid) }),
        queryClient.invalidateQueries({ queryKey: [TASK_BOARD_ROOT] }),
      ]),
  });
}
