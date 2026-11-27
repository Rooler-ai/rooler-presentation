/**
 * What a board's `onItemMove` / `onItemReorder` may answer. The board has
 * already moved the card on screen; the answer says whether it may stay there:
 * `false` or a rejected promise — the save failed, put the card back; anything
 * else, a handler that returns nothing included — kept (the caller's `items`
 * will say). `unknown` so a plain `mutate(...)` handler still fits.
 */
export type OptimisticMoveResult = unknown;

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as PromiseLike<unknown>).then === "function";

/**
 * Runs `revert` when a move's save is refused: the handler answered `false`, or
 * its promise rejected or resolved to `false`. The rejection is consumed here —
 * telling the user is the caller's job (its mutation's `onError`).
 */
export function revertOnFailedMove(result: OptimisticMoveResult, revert: () => void): void {
  if (result === false) {
    revert();
    return;
  }
  if (isThenable(result)) {
    result.then(
      (value) => {
        if (value === false) revert();
      },
      () => revert(),
    );
  }
}
