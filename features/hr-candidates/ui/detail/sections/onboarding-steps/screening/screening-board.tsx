"use client";

import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { useCandidateScreeningQuery } from "../../../../../hooks/use-candidate-screening-query";
import { isCheckDone, passMarkOf } from "../../../../../lib/screening-board";
import { StepBodyBlock } from "../step-body-parts";
import { ScreeningCheckCard } from "./screening-check-card";

/** Closes the body once any check has been reviewed — how the review cards are judged. */
const FOOTNOTE =
  "Blockers are checked first and stop the check on their own. The score only covers driving risk. The pass mark is set in Settings › Hiring pipeline.";

const Line = ({ children }: { children: string }) => (
  <p className="text-sm/5 font-medium text-label-tertiary">{children}</p>
);

/**
 * The Screening step's body (`GET /hr/hiring-cases/{uuid}/screening`): the
 * progress strip — one 40×6 segment per required check, filled once it is
 * passed or overridden — with "N of M done" and the hiring score, then a card
 * per check drawn for where it stands (Figma 5483:92809 while it is out,
 * 5494:95031 once the AI has reviewed it), and the footnote on how reviews
 * are judged. Like the other screening variants it draws no rule under the
 * row's header.
 */
export const ScreeningBoard = ({
  candidateUuid,
  readOnly,
}: {
  candidateUuid: string;
  readOnly: boolean;
}) => {
  const canRead = useCan(PERMISSIONS.SCREENING_CHECK_READ);
  const { data: board, isLoading, isError } = useCandidateScreeningQuery(candidateUuid);

  if (!canRead) {
    return (
      <StepBodyBlock>
        <Line>You don&apos;t have access to screening checks.</Line>
      </StepBodyBlock>
    );
  }
  if (isLoading) {
    return (
      <StepBodyBlock className="gap-2">
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
      </StepBodyBlock>
    );
  }
  if (isError || !board) {
    return (
      <StepBodyBlock>
        <Line>Couldn&apos;t load the screening checks.</Line>
      </StepBodyBlock>
    );
  }

  const passMark = passMarkOf(board);
  const required = board.checks.filter((check) => board.required.includes(check.check_type));
  const reviewed = board.checks.some((check) => check.latest_review);
  const summary = [
    `${board.done} of ${board.total} checks done.`,
    board.hiring_score !== null && board.hiring_score !== undefined
      ? `Hiring score ${board.hiring_score}${passMark !== null ? ` (pass mark ${passMark})` : ""}.`
      : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <StepBodyBlock className="gap-2">
      {board.total > 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-3">
          <div className="flex items-center gap-0.75" aria-hidden>
            {required.map((check) => (
              <span
                key={check.check_type}
                className={cn(
                  "h-1.5 w-10 rounded-xl",
                  isCheckDone(check.status) ? "bg-primary" : "border border-line bg-surface-card",
                )}
              />
            ))}
          </div>
          <p className="text-sm/5 font-medium text-label-tertiary">{summary}</p>
        </div>
      ) : null}
      {board.checks.length === 0 ? <Line>This pipeline requires no screening checks.</Line> : null}
      {board.checks.map((check) => (
        <ScreeningCheckCard
          key={check.uuid ?? check.check_type}
          candidateUuid={candidateUuid}
          check={check}
          passMark={passMark}
          readOnly={readOnly}
        />
      ))}
      {reviewed ? <p className="text-sm/5 font-medium text-label-secondary">{FOOTNOTE}</p> : null}
    </StepBodyBlock>
  );
};
