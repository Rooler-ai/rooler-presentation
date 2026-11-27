/**
 * Pure helpers of the "Task routing" card (handoff 24): an area's ordered
 * department list as the user edits it.
 */

/** Whether two ordered uuid lists are the same list in the same order. */
export function sameOrder(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((uuid, index) => uuid === b[index]);
}

/** The departments the "Add department" picker offers: those not on the list yet. */
export function addableDepartments<T extends { uuid: string }>(
  options: readonly T[],
  chosen: readonly string[],
): T[] {
  const taken = new Set(chosen);
  return options.filter((option) => !taken.has(option.uuid));
}
