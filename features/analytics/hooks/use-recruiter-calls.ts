"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { analyticsKeys } from "../api/query-keys";
import {
  getCandidateCallCorrelation,
  getRecruiterCallFrequency,
  getRecruiterCallScoreSummary,
} from "../api/recruiter-calls";
import { getAnalyticsRange } from "./use-analytics";
import type { AnalyticsPeriod, AnalyticsRangeParams } from "../model/types";

/**
 * The three recruiter-call rollups share one range and one gate, so they share
 * one resolver — each card then owns its own request and loads independently
 * (no waterfall), the way the rest of the dashboard works.
 */
function useRecruiterCallRange(period: AnalyticsPeriod) {
  const scopeKey = useScopeKey();
  const { rangeStart, rangeEnd } = getAnalyticsRange(period);
  const params: AnalyticsRangeParams = { rangeStart, rangeEnd };
  return { scopeKey, rangeStart, rangeEnd, params, enabled: Boolean(scopeKey) };
}

export function useRecruiterCallFrequencyQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useRecruiterCallRange(period);
  return useQuery({
    queryKey: analyticsKeys.recruiterCallFrequency(scopeKey, rangeStart, rangeEnd),
    queryFn: () => getRecruiterCallFrequency(params),
    enabled,
  });
}

export function useRecruiterCallScoreSummaryQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useRecruiterCallRange(period);
  return useQuery({
    queryKey: analyticsKeys.recruiterCallScores(scopeKey, rangeStart, rangeEnd),
    queryFn: () => getRecruiterCallScoreSummary(params),
    enabled,
  });
}

export function useCandidateCallCorrelationQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useRecruiterCallRange(period);
  return useQuery({
    queryKey: analyticsKeys.candidateCallCorrelation(scopeKey, rangeStart, rangeEnd),
    queryFn: () => getCandidateCallCorrelation(params),
    enabled,
  });
}
