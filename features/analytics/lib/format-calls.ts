/**
 * Formatters for the recruiter-call rollups. Pure, so the null-vs-zero rule
 * (BAC-331: a missing measurement renders "—", never a confident 0) is tested
 * in one place instead of re-derived in each card.
 */

/**
 * Talk time across a whole period, so hours lead once there are any:
 * `"—"` / `"45s"` / `"12m"` / `"2h 44m"`. Sub-minute totals keep seconds —
 * "0m" would read as "never called" when someone made one short call.
 */
export const formatTalkTime = (seconds: number | null | undefined): string => {
  if (seconds == null || !Number.isFinite(seconds)) return "—";
  const total = Math.max(0, Math.round(seconds));
  if (total < 60) return `${total}s`;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
};

/**
 * A backend rate — always a fraction 0–1 — as a percent. The multiply lives
 * here and nowhere else, so a rate can't be scaled twice on its way to a card.
 */
export const formatRate = (rate: number | null | undefined): string =>
  rate == null || !Number.isFinite(rate) ? "—" : `${Math.round(rate * 100)}%`;

/**
 * An average score on the rubric's 1–5 scale. One decimal, because the
 * interesting difference between recruiters is fractional.
 */
export const formatScoreAverage = (score: number | null | undefined): string =>
  score == null || !Number.isFinite(score) ? "—" : score.toFixed(1);
