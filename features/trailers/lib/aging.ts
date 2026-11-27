const SECONDS_PER_DAY = 86_400;

/**
 * "Aging" — how long the trailer has been in its current motion state.
 *
 * `motion_duration` is **seconds** on `TrailerRead` (it is minutes on
 * `TruckRead` — same field name, different unit, per the API spec), and the
 * board reads it in days the way a Datatruck-style fleet list does.
 *
 * Under a day renders as `<1d` rather than `0d`: an em dash already means
 * "untracked" in this column, and `0d` reads as the same nothing.
 */
export function formatTrailerAging(seconds: number | null | undefined): string {
  if (seconds == null) return "—";
  const days = Math.floor(seconds / SECONDS_PER_DAY);
  return days < 1 ? "<1d" : `${days}d`;
}
