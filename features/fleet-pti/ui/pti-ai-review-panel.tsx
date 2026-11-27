import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";

import { ScopedLink, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { cn } from "@/shared/lib/cn";
import { IconArrowNarrowUpRight, IconRefreshCw, IconStar06 } from "@/shared/ui/icons";

import { useRerunPtiAiReviewMutation } from "../hooks/use-pti-occurrences";
import { CONCERN_CATEGORY_LABELS } from "../model/labels";
import type { PTIAIConcernSeverity, PTIAIReview, PTIStepResultRead } from "../model/types";

function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center justify-center rounded-[10px] border border-line bg-surface px-2 text-xs/4 font-medium whitespace-nowrap text-label",
        className,
      )}
    >
      {children}
    </span>
  );
}

const SEVERITY_CHIP: Record<PTIAIConcernSeverity, { label: string; tone: string }> = {
  low: { label: "Low", tone: "text-label-secondary" },
  medium: { label: "Medium", tone: "text-accent-orange" },
  high: { label: "High", tone: "text-accent-red" },
};

/** The concern card's footer strip tint — the same severity color, toned down (Figma 6579:145597). */
const SEVERITY_STRIP: Record<PTIAIConcernSeverity, string> = {
  low: "bg-surface-secondary",
  medium: "bg-accent-orange/10",
  high: "bg-accent-red/10",
};

/** The "AI Review …" pill chrome shared by all three states (Figma 6579:145571). */
function AiReviewShell({ tone, children }: { tone: "primary" | "error"; children: ReactNode }) {
  return (
    <section
      className={cn(
        "flex shrink-0 flex-col gap-2 rounded-2xl p-1.5",
        tone === "primary" ? "bg-primary/10" : "bg-accent-red/20",
      )}
    >
      {children}
    </section>
  );
}

/**
 * Advisory AI pass over a submitted inspection (Figma 6579:145571 — pending
 * `Property 1=Default`, failed `Property 1=Variant2`, done `Property
 * 1=Variant3`): a summary line, then each concern with its category,
 * severity, which step it's about, and a link to the Fleet Issue it opened,
 * when one was. It never changes the occurrence's status — approve/reject
 * stays a human call on the buttons above. Renders nothing while there's no
 * review yet (a pending occurrence has `ai_review: null`).
 */
export function PtiAiReviewPanel({
  review,
  occurrenceUuid,
  canRerun = false,
  steps = [],
}: {
  review: PTIAIReview | null | undefined;
  occurrenceUuid: string;
  /** Gate the "Retry" action behind `pti:update`, same as approve/reject. */
  canRerun?: boolean;
  /** Sorted inspection steps — only used to show a concern's step number, as the design does. */
  steps?: PTIStepResultRead[];
}) {
  const rerunMutation = useRerunPtiAiReviewMutation();

  if (!review) return null;

  const handleRerun = () => {
    rerunMutation.mutate(occurrenceUuid, {
      onSuccess: () => showSuccessToast("AI review queued again"),
      onError: (error) => showApiErrorToast(error, "Could not re-run the AI review"),
    });
  };

  const stepPosition = (stepUuid: string | null | undefined) => {
    if (!stepUuid) return null;
    const index = steps.findIndex((s) => s.uuid === stepUuid);
    return index === -1 ? null : index + 1;
  };

  if (review.status === "pending") {
    return (
      <AiReviewShell tone="primary">
        <div className="flex items-center gap-1.5 rounded-[14px] border border-primary bg-surface px-3 py-4">
          <IconStar06 className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <p className="text-sm font-semibold text-primary">AI Review in progress…</p>
        </div>
      </AiReviewShell>
    );
  }

  if (review.status === "error") {
    return (
      <AiReviewShell tone="error">
        <div className="flex items-center gap-1.5 rounded-[14px] border border-accent-red bg-surface px-3 py-4">
          <IconStar06 className="size-4 shrink-0 text-accent-red" aria-hidden="true" />
          <p className="text-sm font-semibold text-accent-red">AI Review Failed</p>
        </div>
        {canRerun ? (
          <Button
            type="button"
            className="h-9 w-fit cursor-pointer gap-1.5 self-end rounded-[10px] shadow-none"
            disabled={rerunMutation.isPending}
            onClick={handleRerun}
          >
            {rerunMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <IconRefreshCw className="size-4" aria-hidden="true" />
            )}
            Retry AI review
          </Button>
        ) : null}
      </AiReviewShell>
    );
  }

  // review.status === "done"
  const hasContent = review.summary || review.concerns?.length;

  return (
    <AiReviewShell tone="primary">
      <div className="flex flex-col gap-3 rounded-[14px] border border-primary bg-surface p-3">
        <div className="flex items-center gap-1.5">
          <IconStar06 className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-primary">AI Review</h2>
        </div>

        {review.summary ? (
          <p className="text-xs font-medium text-label-secondary">{review.summary}</p>
        ) : null}

        {review.concerns?.length ? (
          <ul className="flex flex-col gap-1.5">
            {review.concerns.map((concern, index) => {
              const severity = SEVERITY_CHIP[concern.severity];
              const position = stepPosition(concern.step_uuid);
              return (
                <li
                  key={`${concern.step_uuid ?? "general"}-${index}`}
                  className="overflow-hidden rounded-[10px] border border-line"
                >
                  <div className="flex flex-col gap-0.5 px-3 py-2">
                    {concern.label ? (
                      <p className="text-sm font-medium text-label">{concern.label}</p>
                    ) : null}
                    <p className="text-xs text-label-secondary">{concern.note}</p>
                  </div>
                  <div
                    className={cn(
                      "flex flex-wrap items-center gap-1 border-t border-line p-3",
                      SEVERITY_STRIP[concern.severity],
                    )}
                  >
                    {position != null ? (
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-[10px] border border-line bg-surface text-xs font-medium text-label-secondary">
                        {position}
                      </span>
                    ) : null}
                    {concern.category ? (
                      <Chip>{CONCERN_CATEGORY_LABELS[concern.category]}</Chip>
                    ) : null}
                    <Chip className={severity.tone}>{severity.label}</Chip>
                    {concern.issue_uuid ? (
                      <ScopedLink
                        href={`/fleet/issues/${concern.issue_uuid}`}
                        className="ml-auto flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                      >
                        Open Issue
                        <IconArrowNarrowUpRight className="size-3.5" aria-hidden="true" />
                      </ScopedLink>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}

        {!hasContent ? (
          <p className="text-xs font-medium text-label-secondary">
            Nothing stood out to the AI on this inspection.
          </p>
        ) : null}
      </div>
    </AiReviewShell>
  );
}
