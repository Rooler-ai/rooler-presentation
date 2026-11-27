import { cn } from "@/shared/lib/cn";

import type { LoadStagesRead } from "@/shared/api/generated/models";

import { cancelledStepIndex } from "../../lib/stepper-cancelled";

/* Figma arrow geometry (414:7124): 32px-tall segments with a 15px chevron point
   and a 12px overlap, clipped inside a rounded pill. */
const NOTCH = "15px";
const CLIP_FIRST = `polygon(0 0, calc(100% - ${NOTCH}) 0, 100% 50%, calc(100% - ${NOTCH}) 100%, 0 100%)`;
const CLIP_MIDDLE = `polygon(0 0, calc(100% - ${NOTCH}) 0, 100% 50%, calc(100% - ${NOTCH}) 100%, 0 100%, ${NOTCH} 50%)`;
const CLIP_LAST = `polygon(0 0, 100% 0, 100% 100%, 0 100%, ${NOTCH} 50%)`;

export interface LoadStatusStepperProps {
  /** Server-computed ladder (`GET /loads/{uuid}/stages`); undefined = loading. */
  stages: LoadStagesRead | undefined;
}

/**
 * Read-only progress ladder from `GET /loads/{uuid}/stages`. The server sends
 * all seven rungs in order with display labels and `reached` flags — rendered
 * as-is. `invoiced`/`paid` are independent of the physical stages, so a gap
 * (e.g. paid before invoiced) is real data, not a bug.
 *
 * A cancelled load (`is_cancelled`) keeps the rungs it reached; the rung it was
 * about to take reads "Cancelled" on the red, interlocked like a reached one,
 * and the rungs after it stay unreached (`cancelledStepIndex`).
 */
export function LoadStatusStepper({ stages }: LoadStatusStepperProps) {
  if (!stages) {
    return <div className="h-8 w-full animate-pulse rounded-full bg-surface" />;
  }

  const steps = stages.stages;
  const cancelledIndex = cancelledStepIndex(stages);
  const currentIndex =
    cancelledIndex >= 0 ? cancelledIndex : steps.findIndex((step) => step.key === stages.current);
  // The cancelled rung takes a reached rung's geometry (it ends the run).
  const isReached = (index: number) => steps[index]!.reached || index === cancelledIndex;

  return (
    <div className="flex h-8 w-full overflow-hidden rounded-full bg-surface">
      {steps.map((step, index) => {
        const cancelled = index === cancelledIndex;
        const reached = isReached(index);
        const isFirst = index === 0;
        const isLast = index === steps.length - 1;
        /* A segment interlocks (chevron/notch + overlap) only across a reached
           left neighbour. Around an unreached rung everything renders flat and
           split by a thin rule — including a reached rung after a gap. */
        const prevReached = index > 0 && isReached(index - 1);

        let clipPath: string | undefined;
        if (reached) {
          if (isFirst) {
            clipPath = CLIP_FIRST;
          } else if (isLast) {
            clipPath = prevReached ? CLIP_LAST : undefined;
          } else {
            clipPath = prevReached ? CLIP_MIDDLE : CLIP_FIRST;
          }
        } else if (prevReached) {
          // First future step: notch left to receive the last chevron, flat right.
          clipPath = CLIP_LAST;
        } else {
          clipPath = undefined; // flat rectangle — a not-yet-reached stage
        }

        return (
          <div
            key={step.key}
            className={cn(
              "relative flex h-8 flex-1 items-center justify-center text-sm font-medium text-white",
              prevReached && "-ml-3",
              // 2px gap between flat neighbours (Figma) — the white pill shows
              // through as a thin rule.
              !prevReached && index > 0 && "ml-0.5",
              cancelled ? "bg-accent-red" : reached ? "bg-primary" : "bg-primary-disabled",
            )}
            style={{ clipPath }}
            aria-current={index === currentIndex ? "step" : undefined}
            title={!cancelled && step.at ? new Date(step.at).toLocaleString() : undefined}
          >
            {cancelled ? "Cancelled" : step.label}
          </div>
        );
      })}
    </div>
  );
}
