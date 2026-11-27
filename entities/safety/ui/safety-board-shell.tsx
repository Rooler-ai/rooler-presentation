import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

/**
 * A Safety board page's column: 1360px centred, 20px row gap, bottom padding
 * so the last card clears the viewport. Every tab page under /safety/ wraps
 * its content in this.
 */
export function SafetyBoardShell({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto flex w-full max-w-[1360px] flex-col gap-5 pt-6 pb-8", className)}>
      {children}
    </div>
  );
}

/** The explainer rail: stacked `SafetyRailCard`s, ~300px wide. */
export function SafetyBoardRail({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <aside className={cn("flex min-w-0 flex-[1_1_300px] flex-col gap-4", className)}>
      {children}
    </aside>
  );
}
