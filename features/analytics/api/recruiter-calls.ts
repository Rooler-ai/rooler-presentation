/**
 * Recruiter-call rollups over the RingCentral ingestion pipeline
 * (docs/guides/changes/api-changes-recruiter-call-analytics-2026-09.md §3).
 *
 * Three GETs, each a plain array — small per-recruiter / per-candidate result
 * sets, never a row-per-call list, so none of them paginate. "Recruiter" is
 * attributed through the candidate's assigned recruiter: a call that never
 * matched a candidate is absent from all three and shows up only in the raw
 * `GET /hr/call-recordings` list.
 *
 * Every rate the backend sends is a fraction 0–1; it stays a fraction through
 * the domain type and becomes a percent at format time (`lib/format-calls`),
 * so nothing multiplies twice.
 */

import {
  analyticsCandidateCallStatusCorrelationEndpoint,
  analyticsRecruiterCallFrequencyEndpoint,
  analyticsRecruiterCallScoreSummaryEndpoint,
} from "@/shared/api/generated/analytics/analytics";

import type { AnalyticsRangeParams } from "../model/types";

/** Both bounds are REQUIRED by these three endpoints (unlike the dispatch set). */
const toFilters = (params: AnalyticsRangeParams) => ({
  start_date: params.rangeStart,
  end_date: params.rangeEnd,
});

/** How much a recruiter dialled in the window. */
export interface RecruiterCallFrequency {
  recruiterId: string;
  name: string;
  totalCalls: number;
  distinctCandidates: number;
  totalDurationSeconds: number;
}

/**
 * Call quality per recruiter. Every average is nullable and a null means "not
 * measured", never a measured zero (the BAC-331 rule the rest of this feature
 * follows) — the cards render "—".
 */
export interface RecruiterCallScoreSummary {
  recruiterId: string;
  name: string;
  /** Only calls that actually reached `scored`; the rest are excluded upstream. */
  scoredCalls: number;
  avgPoliteness: number | null;
  avgObjectionHandling: number | null;
  /** Fraction 0–1. */
  criteriaMetRate: number | null;
  /** Fraction 0–1. */
  offScriptRate: number | null;
}

/** Calls a candidate received vs. how far they moved, same window. */
export interface CandidateCallCorrelation {
  candidateId: string;
  name: string;
  calls: number;
  stageChanges: number;
  lastCallAt: string | null;
  lastStageChangeAt: string | null;
}

export async function getRecruiterCallFrequency(
  params: AnalyticsRangeParams,
): Promise<RecruiterCallFrequency[]> {
  const rows = await analyticsRecruiterCallFrequencyEndpoint(toFilters(params));
  return rows
    .map((row) => ({
      recruiterId: row.recruiter_uuid,
      name: row.recruiter_name,
      totalCalls: row.total_calls,
      distinctCandidates: row.distinct_candidates_called,
      totalDurationSeconds: row.total_duration_seconds,
    }))
    .sort((a, b) => b.totalCalls - a.totalCalls);
}

export async function getRecruiterCallScoreSummary(
  params: AnalyticsRangeParams,
): Promise<RecruiterCallScoreSummary[]> {
  const rows = await analyticsRecruiterCallScoreSummaryEndpoint(toFilters(params));
  return rows
    .map((row) => ({
      recruiterId: row.recruiter_uuid,
      name: row.recruiter_name,
      scoredCalls: row.scored_calls,
      avgPoliteness: row.avg_politeness_score ?? null,
      avgObjectionHandling: row.avg_objection_handling_score ?? null,
      criteriaMetRate: row.criteria_met_rate ?? null,
      offScriptRate: row.off_script_rate ?? null,
    }))
    .sort((a, b) => b.scoredCalls - a.scoredCalls);
}

export async function getCandidateCallCorrelation(
  params: AnalyticsRangeParams,
): Promise<CandidateCallCorrelation[]> {
  const rows = await analyticsCandidateCallStatusCorrelationEndpoint(toFilters(params));
  return rows
    .map((row) => ({
      candidateId: row.candidate_uuid,
      name: row.candidate_name,
      calls: row.calls_in_range,
      stageChanges: row.stage_changes_in_range,
      lastCallAt: row.last_call_at ?? null,
      lastStageChangeAt: row.last_stage_change_at ?? null,
    }))
    .sort((a, b) => b.calls - a.calls);
}
