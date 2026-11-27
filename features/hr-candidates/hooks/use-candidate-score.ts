"use client";

import { useMemo } from "react";

import { driverSafetyScoreView, useDriverSafetyScoreQuery } from "@/entities/driver-safety-score";
import type { AppHrSchemasCandidateCandidateRead as CandidateRead } from "@/shared/api/generated/models";

import { hiringScoreView } from "../lib/candidate-score";
import type { CandidateScoreView } from "../model/candidate-score-view";
import { useCandidateHiringCaseQuery } from "./use-candidate-hiring-case-query";
import { useCandidateScreeningQuery } from "./use-candidate-screening-query";

/**
 * The header pill's score (`CandidateScoreView`), or null when there is none
 * to show (no permission, no data, still loading):
 *
 * - before hire, the hiring score from the screening board — the same query
 *   (and cache) as the Screening step, so no second request; off without
 *   `screening_check:read`;
 * - once hired, the hired driver's safety score (`GET /drivers/{uuid}/safety-score`);
 *   off without `driver:read` + `inspection:read`. The driver comes from the
 *   candidate record (`hired_driver`), else the hiring case (`driver`).
 *
 * Every read is gated on its permission, so a viewer without it gets no pill
 * rather than a 403.
 */
export function useCandidateScore(candidate: CandidateRead): CandidateScoreView | null {
  const { data: hiringCase } = useCandidateHiringCaseQuery(candidate.uuid);
  const driverUuid = candidate.hired_driver?.uuid ?? hiringCase?.driver?.uuid ?? null;

  const { data: board } = useCandidateScreeningQuery(candidate.uuid, {
    enabled: driverUuid === null,
  });

  // Gated on `driver:read` + `inspection:read` inside; the same cache as the driver page header.
  const { data: safety } = useDriverSafetyScoreQuery(driverUuid);

  return useMemo(() => {
    if (driverUuid !== null) return safety ? driverSafetyScoreView(safety) : null;
    return board ? hiringScoreView(board) : null;
  }, [driverUuid, safety, board]);
}
