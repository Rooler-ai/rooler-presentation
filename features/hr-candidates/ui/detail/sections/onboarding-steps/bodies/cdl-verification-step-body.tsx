"use client";

import { Skeleton } from "@/shared/ui/components/skeleton";

import { useCandidateCdlVerificationQuery } from "../../../../../hooks/use-candidate-cdl-verification-query";
import { CdlVerificationBoard } from "../cdl/cdl-verification-board";
import { StepBodyBlock } from "../step-body-parts";
import type { StepBodyEntry, StepBodyProps } from "./step-body-entry";

/**
 * The `cdl_verification` step's body: the CDL verification board
 * (`GET /hr/hiring-cases/{uuid}/cdl-verification`, docs/guides/hr/05) — the
 * identity comparison, its blockers, the uploads and photo requests, and the
 * step's commands.
 */
const Body = ({ candidateUuid, step, readOnly }: StepBodyProps) => {
  const { data, isLoading, isError } = useCandidateCdlVerificationQuery(candidateUuid);

  if (isLoading) {
    return (
      <StepBodyBlock className="gap-2">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-40 w-full rounded-[14px]" />
      </StepBodyBlock>
    );
  }
  if (isError || !data) {
    return (
      <StepBodyBlock>
        <p className="text-sm/5 font-medium text-label-tertiary">
          The CDL check couldn&apos;t be loaded.
        </p>
      </StepBodyBlock>
    );
  }
  return (
    <CdlVerificationBoard
      candidateUuid={candidateUuid}
      board={data}
      step={step}
      readOnly={readOnly}
    />
  );
};

export const cdlVerificationStepBody: StepBodyEntry = {
  ready: true,
  Body,
};
