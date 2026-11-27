import { memo, type ComponentType, type ReactNode, type SVGProps } from "react";

import { cn } from "@/shared/lib/cn";
import { kanbanCardActionGuard, TruncatedText } from "@/shared/ui";

import {
  IconClock,
  IconClockStopwatch,
  IconFileSearch02,
  IconPassport,
  IconPhone,
  IconUser02,
} from "@/shared/ui/icons";

import {
  archivesOnLabel,
  candidatePlatformLabel,
  formatDaysShort,
} from "../lib/kanban-column-meta";
import type { CandidateRow } from "../model/candidate-row";
import { CandidateRowMenu, type CandidateRowMenuActions } from "./candidate-row-menu";
import { RecruiterPicker } from "./recruiter-picker";

interface CandidateCardProps extends CandidateRowMenuActions {
  row: CandidateRow;
  onOpen: (id: string) => void;
}

function InfoLabel({
  icon: Icon,
  children,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  children: ReactNode;
}) {
  return (
    <div className="flex h-4 items-center gap-1.5 text-xs text-label-secondary">
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="truncate">{children}</span>
    </div>
  );
}

function InfoValue({ value, empty }: { value: string | null; empty: string }) {
  return (
    <div className={cn("flex h-4 min-w-0 items-center text-xs", !value && "text-label-tertiary")}>
      <TruncatedText>{value ?? empty}</TruncatedText>
    </div>
  );
}

/** Hiring steps done / total as a full-width bar (the table's Next step bar). */
function StepsBar({ done, total }: { done: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.max(0, (done / total) * 100)) : 0;
  return (
    <span
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-label="Hiring steps done"
      className="h-1.5 w-full overflow-hidden rounded-full bg-surface-tertiary"
    >
      <span className="block h-full bg-primary" style={{ width: `${pct}%` }} />
    </span>
  );
}

/**
 * Kanban card for one candidate (Figma 6958:117292): identity row with the
 * time-in-stage chip and the ⋯ menu (Reject / Withdraw), an "Archives in N
 * days" warning chip inside the No response window, a facts box (CDL, AI call, Source, Recruiter, then the hiring steps as the
 * table's Next step shows them) and —
 * when the case waits on the company's own team — a "Your move" box tucked
 * under it (the first blocker owned by `you`).
 * Click opens the candidate; the recruiter picker keeps its clicks and key /
 * pointer presses from the card (no open, no drag).
 */
function CandidateCardImpl({ row, onOpen, onArchive, onAiCall }: CandidateCardProps) {
  const subtitle = [row.position, row.location].filter(Boolean).join(" · ");
  // The server's day count and verdict — the same the table and the column header read.
  const days = row.daysInStage;
  const over = row.overTimeLimit;
  const platform = candidatePlatformLabel(row.sourceName, row.referrerName);
  // The first blocker the team must act on — not the Next step line, which may wait on the driver.
  const yourMove = row.yourMove;
  const archivesOn = archivesOnLabel(row.archivesOn);
  // The table's Next step text — left out when the Your move box below already says it.
  const nextStep = row.nextAction && row.nextAction !== yourMove ? row.nextAction : null;
  // Hired cards are terminal; the board never shows archived ones.

  return (
    <div
      onClick={() => onOpen(row.id)}
      className="flex w-full cursor-pointer flex-col overflow-hidden rounded-[20px] border border-line bg-surface shadow-kanban-card"
    >
      <div className="flex items-start gap-2.5 p-2">
        <div className="min-w-0 flex-1">
          <TruncatedText className="text-sm font-medium text-label">{row.fullName}</TruncatedText>
          {subtitle ? (
            <TruncatedText className="text-xs text-label-secondary">{subtitle}</TruncatedText>
          ) : null}
        </div>
        {days != null ? (
          <span
            className={cn(
              "inline-flex h-6 shrink-0 items-center gap-1 rounded-xl border border-line bg-surface px-2 text-xs tabular-nums",
              over ? "text-accent-red" : "text-label-secondary",
            )}
            title={
              over
                ? row.stageTimeLimitDays != null
                  ? `Over the stage's time limit (${row.stageTimeLimitDays} days)`
                  : "Over the stage's time limit"
                : "Time in stage"
            }
          >
            <IconClock className="size-3 shrink-0" aria-hidden />
            {formatDaysShort(days)}
          </span>
        ) : null}
        <span {...kanbanCardActionGuard} className="inline-flex shrink-0">
          <CandidateRowMenu row={row} onArchive={onArchive} onAiCall={onAiCall} />
        </span>
      </div>
      {archivesOn ? (
        <div className="-mt-1 px-2 pb-2">
          <span
            className="inline-flex h-6 items-center gap-1 rounded-xl border border-line bg-surface px-2 text-xs text-accent-orange"
            title="No activity from the candidate: the case archives as No response"
          >
            <IconClockStopwatch className="size-3 shrink-0" aria-hidden />
            {archivesOn}
          </span>
        </div>
      ) : null}

      <div className="flex flex-col px-2 pb-2">
        <div
          className={cn(
            // Figma 6968:123525: a 100px label column, 8px to the values, rows 16px tall and 7px apart.
            "grid grid-cols-[100px_minmax(0,1fr)] gap-x-2 gap-y-[7px] border border-line px-2 pt-2",
            yourMove ? "-mb-3 rounded-t-xl pb-[19px]" : "rounded-xl pb-2",
          )}
        >
          <InfoLabel icon={IconPassport}>CDL:</InfoLabel>
          <InfoValue value={row.cdlSummary} empty="No CDL details yet" />
          <InfoLabel icon={IconPhone}>AI call:</InfoLabel>
          <InfoValue value={row.aiCallSummary} empty="—" />
          {row.aiCallText ? (
            // The AI's overview of the call, two lines at most; the whole text on hover.
            <div className="col-start-2 -mt-0.5 text-xs/4 text-label-secondary">
              <TruncatedText lines={2}>{row.aiCallText}</TruncatedText>
            </div>
          ) : null}
          <InfoLabel icon={IconFileSearch02}>Source:</InfoLabel>
          <InfoValue value={platform} empty="—" />
          <InfoLabel icon={IconUser02}>Recruiter:</InfoLabel>
          <div className="flex h-4 min-w-0 items-center">
            <span {...kanbanCardActionGuard} className="inline-flex min-w-0 max-w-full">
              <RecruiterPicker
                candidateUuid={row.id}
                currentUuid={row.recruiterUuid}
                currentName={row.recruiterName}
              />
            </span>
          </div>
          {row.progress || nextStep ? (
            <div className="col-span-2 mt-0.5 flex min-w-0 flex-col gap-0.5">
              {row.progress ? (
                <>
                  <span className="text-xs/4 tabular-nums text-label">
                    {row.progress.done} of {row.progress.total} steps
                  </span>
                  <StepsBar done={row.progress.done} total={row.progress.total} />
                </>
              ) : null}
              {nextStep ? (
                <TruncatedText className="text-xs/4 text-label-secondary">{nextStep}</TruncatedText>
              ) : null}
            </div>
          ) : null}
        </div>
        {yourMove ? (
          <div className="relative flex flex-col gap-1 rounded-xl border border-line bg-surface-card p-2 text-xs">
            <span className="text-primary">Your move</span>
            {/* Server text: two lines at most, so a long one never stretches the card. */}
            <TruncatedText lines={2} className="text-label">
              {yourMove}
            </TruncatedText>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Memoized — paired with `useCallback(renderCard, [onOpen])` in the parent so
 * a kanban drag-over (which restructures local state) doesn't fan out to every
 * card. The card is purely a function of its `row` reference and a stable
 * click handler.
 */
export const CandidateCard = memo(CandidateCardImpl);
