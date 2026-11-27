"use client";

import type { IncidentFileAISummaryRead } from "@/shared/api/generated/models";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconStar06, IconXClose } from "@/shared/ui/icons";

import { SectionLabel, ToneDot } from "../parts";

/**
 * "Analyze with AI"'s answer (`POST /incident-files/{uuid}/ai-summary`), in the
 * claim page's AI summary card: the model's summary, then "What's missing"
 * from the rules (records not received, open checks). Nothing is kept — the
 * next click writes a new one. A failure is shown here, as the backend says it
 * (the 503 "AI summaries aren't set up for this workspace yet.").
 */
export function FileAiSummaryCard({
  data,
  error,
  pending,
  onClose,
}: {
  data: IncidentFileAISummaryRead | undefined;
  error: unknown;
  pending: boolean;
  onClose: () => void;
}) {
  const missing = data?.missing ?? [];
  return (
    <section
      aria-label="AI summary"
      aria-busy={pending}
      className="flex flex-col gap-3 rounded-xl border border-accent-violet/40 bg-accent-violet/10 px-5 py-[18px]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <IconStar06 className="size-4 text-accent-violet" />
          <h2 className="text-[15px] font-semibold text-label">AI summary</h2>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label="Close AI summary"
          onClick={onClose}
        >
          <IconXClose />
        </Button>
      </div>
      {pending ? (
        <div className="flex flex-col gap-2" aria-label="Reading the file…">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ) : error ? (
        <p className="text-sm text-label">
          {getApiErrorMessage(error, "Couldn't write the summary.")}
        </p>
      ) : data ? (
        <>
          <p className="text-sm whitespace-pre-line text-label">{data.summary}</p>
          {missing.length > 0 ? (
            <>
              <SectionLabel>What&rsquo;s missing</SectionLabel>
              <ul className="flex flex-col gap-2">
                {missing.map((line) => (
                  <li key={line} className="flex gap-2.5 text-sm text-label">
                    <ToneDot tone="warning" className="mt-1.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
