import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

/**
 * The mono uppercase eyebrow ("STAGE 6 · SETTLEMENT", "DOCUMENTS · 3"):
 * 12px/500, tracked, secondary.
 */
export function SafetySectionLabel({
  children,
  as: Tag = "h2",
  className,
}: {
  children: ReactNode;
  as?: "h2" | "h3" | "p" | "span";
  className?: string;
}) {
  return (
    <Tag
      className={cn(
        "font-mono text-xs/5 font-medium tracking-[0.08em] text-label-secondary uppercase",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
