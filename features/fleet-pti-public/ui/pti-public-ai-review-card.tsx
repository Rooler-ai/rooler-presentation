import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { IconCpuChip01 } from "@/shared/ui/icons";

import type { PTIAIConcern, PTIAIReview } from "../model/types";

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

const SEVERITY_CHIP: Record<PTIAIConcern["severity"], { label: string; tone: string }> = {
  low: { label: "Low", tone: "text-label-secondary" },
  medium: { label: "Medium", tone: "text-accent-orange" },
  high: { label: "High", tone: "text-accent-red" },
};

/**
 * The AI's advisory notes shown back to the driver once the inspection is
 * submitted — summary and concerns only; it never carries the fleet's
 * approve/reject decision or the Issue link (those are for the office).
 */
export function PtiPublicAiReviewCard({ review }: { review: PTIAIReview | null | undefined }) {
  if (!review || review.status !== "done") return null;
  if (!review.summary && !review.concerns?.length) return null;

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3">
      <div className="flex items-center gap-2">
        <IconCpuChip01 className="size-4 shrink-0 text-label-tertiary" aria-hidden="true" />
        <h2 className="text-base/[22px] font-semibold text-label">What Rooler noticed</h2>
      </div>
      {review.summary ? <p className="text-sm text-label">{review.summary}</p> : null}
      {review.concerns?.length ? (
        <ul className="flex flex-col gap-2">
          {review.concerns.map((concern, index) => {
            const severity = SEVERITY_CHIP[concern.severity];
            return (
              <li
                key={`${concern.step_uuid ?? "general"}-${index}`}
                className="flex flex-col gap-1 rounded-xl border border-line bg-surface-card p-2.5"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <Chip className={severity.tone}>{severity.label}</Chip>
                  {concern.label ? (
                    <span className="text-sm font-medium text-label">{concern.label}</span>
                  ) : null}
                </div>
                <p className="text-sm text-label-secondary">{concern.note}</p>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
