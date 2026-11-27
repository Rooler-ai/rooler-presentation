import { cn } from "@/shared/lib/cn";
import { TruncatedText } from "@/shared/ui";

import { timeInStage } from "../../lib/time-in-stage";
import type { CandidateRow } from "../../model/candidate-row";
import { EmptyCell } from "./empty-cell";

/**
 * In stage column: "2 days in stage", red with the limit once the stage's time
 * limit is passed — the server's day count and verdict, so the row agrees with
 * the "Over the time limit" tile and the kanban.
 */
export function InStageCell({ row }: { row: CandidateRow }) {
  const value = timeInStage(row.daysInStage, row.overTimeLimit, row.stageTimeLimitDays);
  if (!value) return <EmptyCell />;
  return (
    <TruncatedText
      lines={2}
      className={cn(
        "text-xs/4 whitespace-normal",
        value.over ? "text-accent-red" : "text-label-tertiary",
      )}
    >
      {value.text}
    </TruncatedText>
  );
}
