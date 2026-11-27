import type { LoadStagesRead } from "@/shared/api/generated/models";

/**
 * Which rung of the stages ladder reads "Cancelled" on a cancelled load: the
 * one right after the furthest rung reached (the step the load was about to
 * take), so a load cancelled while dispatched shows Booked ▸ Assigned ▸
 * Dispatched ▸ Cancelled and the rungs after it stay unreached. The last rung
 * when every one was reached. `-1` while the load is not cancelled.
 */
export function cancelledStepIndex(
  stages: Pick<LoadStagesRead, "is_cancelled" | "stages">,
): number {
  if (!stages.is_cancelled || stages.stages.length === 0) return -1;
  let lastReached = -1;
  stages.stages.forEach((step, index) => {
    if (step.reached) lastReached = index;
  });
  return Math.min(lastReached + 1, stages.stages.length - 1);
}
