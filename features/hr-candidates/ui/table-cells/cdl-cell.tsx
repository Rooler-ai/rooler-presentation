import { TruncatedText } from "@/shared/ui";

import type { CandidateRow } from "../../model/candidate-row";
import { EmptyCell } from "./empty-cell";

/** CDL column: "CDL-A · TN · 9 yrs · H" (class · state · years · endorsements), else a dash. */
export function CdlCell({ row }: { row: CandidateRow }) {
  if (!row.cdlSummary) return <EmptyCell />;
  return (
    <TruncatedText lines={2} className="text-sm/5 font-medium whitespace-normal text-label">
      {row.cdlSummary}
    </TruncatedText>
  );
}
