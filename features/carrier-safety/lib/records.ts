/**
 * The 24-month rule (handoff §0): current records first, older ones in a
 * collapsed "Historical (N)" section. Lists fetched with `period=all` carry
 * `in_sms_window` per record; this splits them without reordering.
 */
export function splitBySmsWindow<T extends { in_sms_window?: boolean | null }>(
  items: readonly T[],
): { current: T[]; historical: T[] } {
  const current: T[] = [];
  const historical: T[] = [];
  for (const item of items) {
    // A record that doesn't say is treated as current — never hide it in the fold.
    (item.in_sms_window === false ? historical : current).push(item);
  }
  return { current, historical };
}
