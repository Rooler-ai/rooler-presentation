"use client";

import { useId, useState } from "react";

import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconChevronDown } from "@/shared/ui/icons";

import { useCandidateActivityTranscriptQuery } from "../../../../hooks/use-candidate-activity-transcript-query";
import { toTranscriptTurns } from "../../../../lib/activity-feed";

export interface ActivityTranscriptProps {
  callUuid: string;
  /** The call is still in flight — new turns keep arriving. */
  live: boolean;
  /** The candidate — the caller's side of the transcript goes by their first name. */
  candidateName: string;
  /** The feed opens its newest call's transcript; every other one starts closed. */
  defaultOpen?: boolean;
}

/**
 * "Show transcript" / "Hide transcript" (Figma 5526:78405): a primary text
 * toggle with a 16px chevron that flips open, over the transcript box — a
 * 12px-radius bordered frame, 8px between lines, an 82px speaker column in
 * the label colour and the line beside it in secondary, both 12/16. The
 * call's turns are read only once the box is open: a candidate can have
 * dozens of calls.
 */
export const ActivityTranscript = ({
  callUuid,
  live,
  candidateName,
  defaultOpen = false,
}: ActivityTranscriptProps) => {
  const [open, setOpen] = useState(defaultOpen);
  const boxId = useId();
  const { data, isLoading, isError } = useCandidateActivityTranscriptQuery(callUuid, {
    enabled: open,
    live,
  });
  const turns = data ? toTranscriptTurns(data, candidateName) : [];

  return (
    <div className="flex w-full flex-col gap-1">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={boxId}
        className="flex cursor-pointer items-center gap-1 self-start rounded-sm text-sm/5 font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {open ? "Hide transcript" : "Show transcript"}
        <IconChevronDown
          className={cn("size-4 transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>
      {open ? (
        <div id={boxId} className="w-full rounded-xl border border-line px-3 py-2">
          {isLoading ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ) : turns.length === 0 ? (
            <p className="text-xs/4 font-medium text-label-tertiary">
              {isError ? "Could not load the transcript." : "No transcript for this call."}
            </p>
          ) : (
            <dl className="flex flex-col gap-2 text-xs/4 font-medium">
              {turns.map((turn, index) => (
                <div key={index} className="flex items-start gap-3">
                  <dt className="w-20.5 shrink-0 text-label">{turn.speaker}</dt>
                  <dd className="min-w-0 flex-1 text-label-secondary">{turn.text}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      ) : null}
    </div>
  );
};
