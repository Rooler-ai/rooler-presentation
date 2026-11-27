"use client";

import type { AISummaryRead } from "@/shared/api/generated/models";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { Button } from "@/shared/ui/components/button";
import { IconStar06, IconXClose } from "@/shared/ui/icons";

import { aiSummaryFooter } from "../../lib/claim-labels";
import { SectionLabel, ToneDot } from "../primitives";

/**
 * "Analyze with AI" (`POST /claims/{uuid}/ai-summary`): the summary, the
 * checks before closing and the sources it read. Not rendered — the designer
 * hasn't decided whether it stays on the Activity tab (plan Q1); the Activity
 * section mounts it, with its button, once that answer comes.
 */
export function AiSummaryCard({
  data,
  error,
  pending,
  onClose,
}: {
  data: AISummaryRead | undefined;
  error: unknown;
  pending: boolean;
  onClose: () => void;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-accent-violet/40 bg-accent-violet/10 px-5 py-[18px]">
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
        <p className="text-sm text-label-secondary">Reading the claim…</p>
      ) : error ? (
        // 503: "AI summaries aren't set up for this workspace yet." — as sent.
        <p className="text-sm text-label">
          {getApiErrorMessage(error, "Couldn't write the summary.")}
        </p>
      ) : data ? (
        <>
          <p className="text-sm text-label">{data.summary}</p>
          {data.checks && data.checks.length > 0 ? (
            <>
              <SectionLabel>Before closing</SectionLabel>
              <ul className="flex flex-col gap-2">
                {data.checks.map((check) => (
                  <li key={check.text} className="flex gap-2.5 text-sm text-label">
                    <ToneDot tone={check.level === "ok" ? "success" : "warning"} />
                    <span>{check.text}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <p className="text-[13px] text-label-secondary">{aiSummaryFooter(data.sources)}</p>
        </>
      ) : null}
    </section>
  );
}
