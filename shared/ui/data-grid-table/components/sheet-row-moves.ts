/**
 * Planner for the spreadsheet's row-move fast path. When a data pass changes
 * only the ORDER of sheet lines (a status resort moving one row, the usual
 * case), tearing the whole tbody down with `setData` costs 100-400ms and
 * remounts every portal cell — while jspreadsheet's `moveRow` relocates the
 * existing `<tr>` (portal content riding inside) and re-stamps the td
 * coordinates itself. This module only PLANS: given the previous and next
 * line-key sequences (row ids + group-band keys, i.e. the layoutKey lines),
 * it answers "is this a pure permutation small enough to apply as moves, and
 * which moves" — the sheet component applies them.
 */

export interface RowMovePlan {
  /**
   * `moveRow(from, to)` calls in application order. Each op's indices are
   * valid for the sheet state AFTER the previous ops, mirroring how the plan
   * was simulated.
   */
  ops: Array<[from: number, to: number]>;
  /**
   * For every NEW position, the OLD index its line came from — for permuting
   * y-indexed bookkeeping (the painted text matrix) before value-diffing.
   */
  sourceIndexByNewIndex: number[];
}

/**
 * Returns a plan when `nextKeys` is a permutation of `prevKeys` reachable in
 * at most `maxMoves` single-row moves; `null` otherwise (membership changed,
 * duplicate keys make the mapping ambiguous, or the shuffle is too large to
 * beat one `setData` — each move runs jspreadsheet's full reference scan).
 */
export const planRowMoves = (
  prevKeys: readonly string[],
  nextKeys: readonly string[],
  maxMoves: number,
): RowMovePlan | null => {
  if (prevKeys.length !== nextKeys.length) return null;

  const oldIndexByKey = new Map<string, number>();
  for (let i = 0; i < prevKeys.length; i++) {
    const key = prevKeys[i]!;
    if (oldIndexByKey.has(key)) return null; // duplicate — ambiguous mapping
    oldIndexByKey.set(key, i);
  }

  const sourceIndexByNewIndex: number[] = [];
  for (const key of nextKeys) {
    const oldIndex = oldIndexByKey.get(key);
    if (oldIndex === undefined) return null; // membership changed
    sourceIndexByNewIndex.push(oldIndex);
  }

  // The lines that KEEP their relative order are a longest increasing run of
  // old indices; only the others have to move. That is the minimum: one row
  // changing place is ONE move whichever way it went. (The previous planner
  // only ever pulled the wanted line UP from below, so a row that sank five or
  // more places cost five-plus moves, blew the budget and fell back to
  // `setData` — every portal cell remounting on an ordinary status change.)
  const stable = longestIncreasingRun(sourceIndexByNewIndex);
  if (nextKeys.length - stable.size > maxMoves) return null;

  const newIndexByKey = new Map<string, number>();
  nextKeys.forEach((key, index) => newIndexByKey.set(key, index));

  // `settled` lines already sit in their final relative order: the stable run
  // first, then each mover as it lands. Movers go in ascending target order,
  // each dropped in front of the first settled line that belongs after it —
  // which keeps the settled set sorted, so once every mover has landed the
  // whole sequence is `nextKeys`. Lines still waiting to move are ignored when
  // picking the spot; they leave later.
  const working = [...prevKeys];
  const settled = new Set<string>();
  stable.forEach((newIndex) => settled.add(nextKeys[newIndex]!));
  const ops: Array<[number, number]> = [];
  for (let newIndex = 0; newIndex < nextKeys.length; newIndex++) {
    if (stable.has(newIndex)) continue;
    const key = nextKeys[newIndex]!;
    const from = working.indexOf(key);
    working.splice(from, 1);
    let to = working.findIndex(
      (other) => settled.has(other) && newIndexByKey.get(other)! > newIndex,
    );
    if (to === -1) to = working.length;
    // `to` is the index AFTER the removal — the contract of jspreadsheet's
    // `moveRow(from, to)` in both directions (it splices the same way).
    working.splice(to, 0, key);
    settled.add(key);
    if (from !== to) ops.push([from, to]);
  }

  return { ops, sourceIndexByNewIndex };
};

/**
 * Positions (indices INTO `values`) of one longest strictly increasing
 * subsequence — patience sorting, O(n log n). `values` are distinct here (old
 * indices of a permutation).
 */
const longestIncreasingRun = (values: readonly number[]): Set<number> => {
  const tails: number[] = []; // tails[len-1] = position of the smallest tail of a run of `len`
  const previous: number[] = new Array<number>(values.length).fill(-1);
  for (let position = 0; position < values.length; position++) {
    const value = values[position]!;
    let low = 0;
    let high = tails.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (values[tails[mid]!]! < value) low = mid + 1;
      else high = mid;
    }
    if (low > 0) previous[position] = tails[low - 1]!;
    tails[low] = position;
  }
  const run = new Set<number>();
  for (
    let position = tails[tails.length - 1] ?? -1;
    position !== -1;
    position = previous[position]!
  ) {
    run.add(position);
  }
  return run;
};
