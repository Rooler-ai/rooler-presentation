/**
 * Whether an SOP's review is due: `next_review_on` (a calendar day) is today
 * or earlier — the day the backend opens its "Review {SOP}" card.
 */
export function isSopReviewDue(nextReviewOn: string | null | undefined, today: Date): boolean {
  if (!nextReviewOn) return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(nextReviewOn);
  if (!match) return false;
  const due = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return due.getTime() <= day.getTime();
}
