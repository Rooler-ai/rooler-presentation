import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

type ScoreCardProps = {
  title: string;
  /** The chip beside the title — "Active drivers" / "New candidates". */
  audience: string;
  audienceClassName: string;
  description: ReactNode;
  children: ReactNode;
};

/**
 * One column of the Scores block (Figma 5772:95171 / 5772:95270): a white card,
 * a title with an audience chip over a description, rows divided by hairlines.
 */
export const ScoreCard = ({
  title,
  audience,
  audienceClassName,
  description,
  children,
}: ScoreCardProps) => (
  <div className="flex min-w-0 flex-col divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
    <div className="flex flex-col gap-0.5 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base leading-6 font-medium text-label">{title}</h3>
        <span
          className={cn(
            "inline-flex h-6 items-center rounded-[14px] bg-surface-card px-2 text-xs leading-[18px] font-medium",
            audienceClassName,
          )}
        >
          {audience}
        </span>
      </div>
      <p className="text-sm leading-5 text-label-secondary">{description}</p>
    </div>
    {children}
  </div>
);

/** Small grey copy under a row (the design's tertiary explanations). */
export const ScoreNote = ({ children }: { children: ReactNode }) => (
  <p className="text-xs leading-[18px] text-label-tertiary">{children}</p>
);
