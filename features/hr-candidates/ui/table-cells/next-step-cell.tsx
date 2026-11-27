import { TruncatedText } from "@/shared/ui";

import type { CandidateRow } from "../../model/candidate-row";
import { EmptyCell } from "./empty-cell";

/**
 * Next step column: hiring steps done / total ("2/5") with a 97px progress bar,
 * then what holds the candidate up next — the first blocker, else the first
 * open step (`nextActionOf`). A row that isn't a hiring case, or one the
 * member may not read, has neither and shows a dash.
 */
export function NextStepCell({ row }: { row: CandidateRow }) {
  const { progress, nextAction } = row;
  if (!progress && !nextAction) return <EmptyCell />;

  const pct =
    progress && progress.total > 0
      ? Math.min(100, Math.max(0, (progress.done / progress.total) * 100))
      : 0;

  // Figma 6949:114094: "2/5", the 97×6 bar and the next action stacked 2px apart. The fill is a
  // plain bar clipped by the track's rounded ends (its right end stays square).
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      {progress ? (
        <>
          <span className="text-xs/4 tabular-nums text-label">
            {progress.done}/{progress.total}
          </span>
          <span
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={progress.total}
            aria-valuenow={progress.done}
            aria-label="Hiring steps done"
            className="h-1.5 w-[97px] overflow-hidden rounded-full bg-surface-tertiary"
          >
            <span className="block h-full bg-primary" style={{ width: `${pct}%` }} />
          </span>
        </>
      ) : null}
      {nextAction ? (
        <TruncatedText className="text-xs/4 text-label-secondary">{nextAction}</TruncatedText>
      ) : null}
    </span>
  );
}
