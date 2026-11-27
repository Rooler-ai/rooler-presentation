import type { TaskRead } from "@/shared/api/generated/models";

type Assignee = NonNullable<TaskRead["assignees"]>[number];

export interface CompanyMoveSplit {
  /** Assignees who can reach the new company — they stay on the card. */
  kept: Assignee[];
  /** Assignees without access — the move takes them off the card. */
  removed: Assignee[];
}

/**
 * A card's assignees split by access to the company it moves to. The backend
 * refuses the move (422) while an assignee cannot reach the new company, so the
 * move sends `kept` as `assignee_uuids` in the same PATCH once the user agrees.
 */
export function splitAssigneesByAccess(
  assignees: readonly Assignee[] | null | undefined,
  allowed: ReadonlySet<string>,
): CompanyMoveSplit {
  const kept: Assignee[] = [];
  const removed: Assignee[] = [];
  for (const person of assignees ?? []) {
    (allowed.has(person.uuid.toLowerCase()) ? kept : removed).push(person);
  }
  return { kept, removed };
}
