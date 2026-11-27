"use client";

import { cn } from "@/shared/lib/cn";

import type { PageState } from "../model/application-form";

/**
 * The 16-segment page bar over the form: the open page in brand colour, a
 * complete page tinted, a visited page with answers missing in orange, the rest
 * grey. Each segment is a 44px-tall button that jumps to its page.
 */
export function ApplicationPageBar({
  pages,
  current,
  onSelect,
}: {
  pages: PageState[];
  /** `null` on "Review and sign". */
  current: number | null;
  onSelect: (page: number) => void;
}) {
  return (
    <div role="group" aria-label="Application pages" className="flex gap-1">
      {pages.map((page) => {
        const isCurrent = page.number === current;
        const status = page.complete
          ? "complete"
          : page.visited
            ? `${page.missing_count} missing`
            : "not started";
        return (
          <button
            key={page.number}
            type="button"
            onClick={() => onSelect(page.number)}
            aria-label={`Page ${page.number}: ${page.title} (${status})`}
            aria-current={isCurrent ? "step" : undefined}
            className="flex h-11 min-w-0 flex-1 items-center"
          >
            <span
              aria-hidden
              className={cn(
                "block h-1.5 w-full rounded-full transition-colors",
                isCurrent
                  ? "bg-primary"
                  : page.complete
                    ? "bg-primary/40"
                    : page.visited
                      ? "bg-accent-orange"
                      : "bg-line",
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
