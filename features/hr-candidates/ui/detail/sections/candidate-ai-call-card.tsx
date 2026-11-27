"use client";

import React from "react";

import { CallRecordingSection } from "@/entities/voice-assistant";
import { DetailSideCard, DetailSideCardRow } from "@/shared/ui";

import { useCandidateHiringCaseQuery } from "../../../hooks/use-candidate-hiring-case-query";
import { aiCallTriesLabel } from "../../../lib/ai-call";
import { aiCallSummaryOf } from "../../../lib/board-fields";

export interface CandidateAiCallCardProps {
  candidateUuid: string;
}

/**
 * The rail's "AI call" card (FRONTEND-306): the case's AI call — the one
 * scheduled or in progress, else the latest (`CaseDetailRead.ai_call`). Its
 * state ("Scheduled · 2:30 PM", "Qualified · 4 min"), whether the company's
 * triggers started it, the tries so far, what the recruiter asked the AI to
 * ask, the AI's summary of the latest call and that call's recording (read
 * only once "Listen" is pressed). Nothing when the case never had an AI call.
 */
export const CandidateAiCallCard = React.memo(function CandidateAiCallCard({
  candidateUuid,
}: CandidateAiCallCardProps) {
  const { data: hiringCase } = useCandidateHiringCaseQuery(candidateUuid);
  const call = hiringCase?.ai_call;
  if (!call) return null;

  const tries = aiCallTriesLabel(call.attempts);
  const instructions = call.instructions?.trim();
  const summary = call.summary?.trim();

  return (
    <DetailSideCard
      title="AI call"
      className="gap-2"
      action={
        call.automatic ? (
          <span className="inline-flex h-6 items-center rounded-xl border border-line bg-surface px-2 text-xs/4.5 font-medium text-label-secondary">
            Automatic
          </span>
        ) : null
      }
    >
      <DetailSideCardRow label="Status :">{aiCallSummaryOf(call)}</DetailSideCardRow>
      {tries ? <DetailSideCardRow label="Tries :">{tries}</DetailSideCardRow> : null}
      {instructions ? (
        <DetailSideCardRow label="Asked :" className="items-start">
          <span className="break-words whitespace-pre-line">{instructions}</span>
        </DetailSideCardRow>
      ) : null}
      {summary ? <p className="text-sm/5 font-medium text-label">{summary}</p> : null}
      {call.last_call_uuid ? <CallRecordingSection callUuid={call.last_call_uuid} /> : null}
    </DetailSideCard>
  );
});
