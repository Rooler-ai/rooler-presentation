"use client";

import { useState } from "react";

import type { AppSafetyDisputesSchemasDisputesCandidateRead as CandidateRead } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { TruncatedText } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconArrowNarrowRight, IconEdit02, IconFlag02 } from "@/shared/ui/icons";

import { useDismissCandidateMutation } from "../../hooks/use-dispute-mutations";
import { useDisputeCandidatesQuery } from "../../hooks/use-disputes-queries";
import { candidateMetaLine } from "../../lib/dispute-display";
import { CandidateStepDialog } from "./candidate-step-dialog";

/** New dispute's record key for a candidate (`violation:{uuid}` / `crash:{uuid}`). */
const candidateRecordKey = (candidate: CandidateRead): string | null =>
  candidate.violation_uuid
    ? `violation:${candidate.violation_uuid}`
    : candidate.crash_uuid
      ? `crash:${candidate.crash_uuid}`
      : null;

function CandidateCard({
  candidate,
  canWrite,
  onOpenNew,
}: {
  candidate: CandidateRead;
  canWrite: boolean;
  onOpenNew: (recordKey: string | null) => void;
}) {
  const dismiss = useDismissCandidateMutation();
  const [stepOpen, setStepOpen] = useState(false);

  return (
    <li className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-card text-label"
      >
        <IconFlag02 className="size-5" />
      </span>
      <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1.5 font-medium">
          <TruncatedText className="text-base/5 text-label">{candidate.title}</TruncatedText>
          {/* One line on a wide screen, as the frame; two where the card narrows. */}
          <TruncatedText lines={2} className="text-sm/5 text-label-secondary">
            {candidate.text}
          </TruncatedText>
          {/* The frame's third line: the next step and who looks at it (BAC-505). */}
          <TruncatedText className="text-xs/4 text-label-tertiary">
            {candidateMetaLine(candidate)}
          </TruncatedText>
        </div>
        {canWrite ? (
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-9 rounded-xl border-line text-label-secondary shadow-none"
              aria-label={`Owner and next step: ${candidate.title}`}
              onClick={() => setStepOpen(true)}
            >
              <IconEdit02 className="size-4" aria-hidden />
            </Button>
            {candidate.decision === "suggested" ? (
              <Button
                type="button"
                variant="outline"
                className="h-9 rounded-xl border-line px-3 shadow-none"
                disabled={dismiss.isPending}
                onClick={() => dismiss.mutate({ uuid: candidate.uuid })}
              >
                Don&apos;t file
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-9 rounded-xl border-line text-primary shadow-none"
              aria-label={`New dispute: ${candidate.title}`}
              onClick={() => onOpenNew(candidateRecordKey(candidate))}
            >
              <IconArrowNarrowRight className="size-4" aria-hidden />
            </Button>
          </div>
        ) : null}
      </div>
      {canWrite ? (
        <CandidateStepDialog candidate={candidate} open={stepOpen} onOpenChange={setStepOpen} />
      ) : null}
    </li>
  );
}

/**
 * "Not disputed" (Figma 6301:104947): what the nightly job decided not to
 * dispute, and why, plus its suggestions — a card per row under the panel's
 * tab row; the arrow opens New dispute on that record, a suggestion also gets
 * "Don't file", the pencil sets the owner and the next step (the third line,
 * BAC-505). Dismissed rows drop out.
 */
export function NotDisputedList({ onOpenNew }: { onOpenNew: (recordKey: string | null) => void }) {
  const canWrite = useCan(PERMISSIONS.DATAQS_WRITE);
  const { data, isPending, isError, refetch } = useDisputeCandidatesQuery();
  const rows = (data ?? []).filter((c) => c.decision !== "dismissed");

  return (
    <div className="flex min-h-0 flex-1 flex-col pt-3">
      {isPending ? (
        <div className="flex flex-col gap-1.5" aria-busy="true">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-[92px] rounded-2xl" />
          ))}
        </div>
      ) : isError ? (
        <CompactErrorFallback message="Couldn't load this list." onRetry={() => void refetch()} />
      ) : rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-label-secondary">
          Nothing to explain right now.
        </p>
      ) : (
        <ul aria-label="Not disputed" className="flex min-h-0 flex-col gap-1.5 overflow-y-auto">
          {rows.map((candidate) => (
            <CandidateCard
              key={candidate.uuid}
              candidate={candidate}
              canWrite={canWrite}
              onOpenNew={onOpenNew}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
