"use client";

import { useEffect, useState } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { cn } from "@/shared/lib/cn";
import {
  HIRING_STAGE_LABEL,
  HIRING_STAGE_ORDER,
  HiringStage,
  isHiringStage,
} from "@/entities/hr-pipeline";

import { stageMoveKind } from "../lib/stage-move";
import type { CandidateRow } from "../model/candidate-row";
import { StageBadge } from "./table-cells/stage-badge";
import { useStageMove } from "./use-stage-move";

/**
 * The table's Stage cell: the stage as an outline badge (Figma 6951:86693).
 * With `candidate:update` the badge is the trigger of an inline dropdown of the
 * six fixed stages — picking one moves the candidate through `useStageMove`
 * (reverting on failure): an earlier stage asks why first, Hired opens the
 * Move to Active intercept. An archived or hired row is read-only: the backend
 * refuses to move it.
 */
export function StageSelectCell({ row, disabled }: { row: CandidateRow; disabled?: boolean }) {
  const { requestMove, isPending, dialogs } = useStageMove();
  const [internal, setInternal] = useState<HiringStage>(row.stage);

  useEffect(() => {
    setInternal(row.stage);
  }, [row.stage]);

  const archived = row.archivedAt != null;
  const hired = row.stage === HiringStage.hired || row.hiredAt != null;

  const handleChange = (next: string) => {
    if (next === internal || !isHiringStage(next)) return;
    // Optimistic only for a move that goes out at once; Hired and a move back
    // wait on their dialogs.
    if (stageMoveKind(row.stage, next) === "forward") setInternal(next);
    requestMove({
      uuid: row.id,
      name: row.fullName || "The candidate",
      from: row.stage,
      to: next,
      onReverted: () => setInternal(row.stage),
    });
  };

  const badge = <StageBadge stage={internal} archived={archived} />;

  if (disabled || archived || hired) return badge;

  return (
    <>
      <Select value={internal} onValueChange={handleChange} disabled={isPending}>
        <SelectTrigger
          aria-label="Stage"
          className={cn(
            // The badge is the control: no field chrome around it. `!` beats the
            // grid's density sizing of body select triggers.
            "!h-auto !min-h-0 w-auto max-w-full justify-start gap-1 !border-none bg-transparent !p-0 shadow-none",
            "rounded-[10px] focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-0",
            "disabled:opacity-100",
            "[&>svg]:hidden",
          )}
        >
          <SelectValue>{badge}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {HIRING_STAGE_ORDER.map((stage) => (
            <SelectItem key={stage} value={stage}>
              {HIRING_STAGE_LABEL[stage]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {dialogs}
    </>
  );
}
