"use client";

import { CallRecordingSection } from "@/entities/voice-assistant";
import { IconAlertTriangle } from "@/shared/ui/icons";

import type { AiCallFinishedDetail } from "../../../../lib/ai-call";

/**
 * Under a finished AI call try (`hiring_case.ai_call_finished`): the AI's
 * summary, what the candidate answered (label → value), the recruiter's own
 * questions with their answers, what the AI flagged (warning lines) and the
 * call's recording — fetched only once "Listen" is pressed.
 */
export function AiCallActivityDetails({ detail }: { detail: AiCallFinishedDetail }) {
  const { summary, answers, recruiterAnswers, notes, voiceCallUuid } = detail;
  return (
    <div className="flex flex-col gap-2">
      {summary ? <p className="text-sm/5 font-medium text-label">{summary}</p> : null}

      {answers.length || recruiterAnswers.length ? (
        <dl className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-xl border border-line bg-surface p-2 text-xs/4.5 font-medium">
          {answers.map((line) => (
            <AnswerRow key={`a:${line.label}`} label={line.label} value={line.value} />
          ))}
          {recruiterAnswers.map((line, index) =>
            line.question ? (
              <AnswerRow key={`r:${index}`} label={line.question} value={line.answer} />
            ) : (
              <dd key={`r:${index}`} className="col-span-2 text-label">
                {line.answer}
              </dd>
            ),
          )}
        </dl>
      ) : null}

      {notes.length ? (
        <ul aria-label="Flagged by the AI call" className="flex flex-col gap-1">
          {notes.map((note, index) => (
            <li
              key={`${index}:${note}`}
              className="flex items-start gap-1.5 text-xs/4.5 font-medium text-accent-orange"
            >
              <IconAlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>{note}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {voiceCallUuid ? <CallRecordingSection callUuid={voiceCallUuid} /> : null}
    </div>
  );
}

function AnswerRow({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="break-words text-label-secondary">{label}</dt>
      <dd className="break-words text-label">{value}</dd>
    </>
  );
}
