import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

/**
 * A detail tab's two-column body (Figma 2778:42276 / 5391:97928): the main
 * column's blocks 4px apart, the rail beside it. `xl` is where the rail sits
 * beside the main column, each owning its own scroll; below it the rail
 * stacks under and the body scrolls. The host must not scroll the frame
 * around it (the truck page lists such a tab as self-scrolling).
 */
export function DetailTabColumns({
  rail,
  children,
  className,
}: {
  rail: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto xl:flex-row xl:overflow-hidden",
        className,
      )}
    >
      <div className="flex flex-col gap-1 xl:min-h-0 xl:min-w-0 xl:flex-1 xl:overflow-y-auto">
        {children}
      </div>
      <aside className="shrink-0 xl:w-103 xl:overflow-y-auto">{rail}</aside>
    </div>
  );
}
