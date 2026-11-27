"use client";

import type { MouseEvent } from "react";

import {
  assistantPipelineSummary,
  PROVIDERS,
  type AssistantRow,
} from "@/features/voice-assistants";
import { Can, PERMISSIONS } from "@/shared/rbac";
import { ScopedLink, SearchField } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconPlus } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

export interface AssistantRailProps {
  rows: AssistantRow[];
  total: number;
  isLoading: boolean;
  /** Collapsed to zero width by the pane header's toggle. */
  isOpen: boolean;
  selectedUuid: string | null;
  /** On the create route the draft holds the selection, so no row is active. */
  isCreating: boolean;
  search: string;
  onSearchChange: (next: string) => void;
  onCreate: () => void;
  /** Builds the deep link for a row so middle-click / open-in-new-tab still work. */
  hrefFor: (uuid: string) => string;
  /**
   * Intercepts a plain left-click so the pane can guard unpublished edits.
   * Returning `false` cancels the navigation (the guard dialog takes over).
   */
  onSelect: (uuid: string) => boolean;
}

/**
 * The list rail that replaced the assistants table. Selection drives the pane
 * beside it, so the rail carries only what you pick between: name and the
 * transcriber · model · voice pipeline.
 */
export function AssistantRail({
  rows,
  total,
  isLoading,
  isOpen,
  selectedUuid,
  isCreating,
  search,
  onSearchChange,
  onCreate,
  hrefFor,
  onSelect,
}: AssistantRailProps) {
  /** `total` ignores `search`, so this stays true while a search shows no hits. */
  const isSearchable = isLoading || total > 0;

  const handleClick = (event: MouseEvent<HTMLAnchorElement>, uuid: string) => {
    // Let the browser handle modified clicks (new tab / new window) natively.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    if (!onSelect(uuid)) event.preventDefault();
  };

  return (
    // The outer shell animates width; the inner column keeps its full 264px so
    // the rows slide out of view instead of reflowing on the way.
    <div
      aria-hidden={!isOpen}
      inert={!isOpen ? true : undefined}
      className={cn(
        "h-full shrink-0 overflow-hidden bg-surface transition-[width] duration-300 ease-in-out",
        isOpen ? "w-[264px] border-r border-line" : "w-0",
      )}
    >
      <div className="flex h-full w-[264px] flex-col">
        {/* The app's second band: 54px of content plus its 1px rule. The
            sidebar's company switcher reaches the same 55px by carrying that
            rule on a wrapper; ours sits inside the box, so the number differs
            while the line lands level. Keep in step with the pane header. */}
        <div className="flex h-[55px] shrink-0 items-center gap-2 border-b border-line px-4">
          <h2 className="text-sm font-semibold text-label">Assistants</h2>
          <span className="rounded-full bg-surface-tertiary px-1.5 py-0.5 text-xs font-medium text-label-secondary">
            {isLoading ? "—" : total}
          </span>
        </div>

        {/* Nothing to search through until the company has an assistant. Note
            this keys off the *unfiltered* total, not `rows` — a search that
            matched nothing must keep the field so it can be cleared. */}
        {isSearchable ? (
          <div className="shrink-0 p-3">
            <SearchField
              value={search}
              onChange={onSearchChange}
              placeholder="Search assistants…"
              aria-label="Search assistants"
            />
          </div>
        ) : null}

        <nav aria-label="Assistants" className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          {isLoading ? (
            <div className="flex flex-col gap-1">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-[62px] rounded-xl" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            // An empty company is already spelled out by the pane's empty state
            // beside this — repeating it here would just be noise.
            search.trim() ? (
              <p className="py-8 text-center text-sm text-label-secondary">
                No assistants match “{search.trim()}”.
              </p>
            ) : null
          ) : (
            <ul className="flex flex-col gap-1">
              {rows.map((row) => {
                const isSelected = row.id === selectedUuid;
                const pipeline = assistantPipelineSummary(row);

                return (
                  <li key={row.id}>
                    <ScopedLink
                      href={hrefFor(row.id)}
                      onClick={(e) => handleClick(e, row.id)}
                      aria-current={isSelected ? "page" : undefined}
                      className={cn(
                        "flex flex-col gap-0.5 rounded-xl px-3 py-2.5 transition-colors",
                        // Transparent on every row so selecting one never nudges
                        // the layout by the border's width.
                        "outline-2 -outline-offset-2 outline-transparent",
                        "focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                        isSelected
                          ? "bg-surface outline-primary"
                          : "bg-surface-card hover:bg-surface-tertiary",
                      )}
                    >
                      <span className="flex items-center gap-1.5">
                        {!row.isActive ? (
                          <span
                            className="size-1.5 shrink-0 rounded-full bg-label-quaternary"
                            aria-label="Inactive"
                          />
                        ) : null}
                        <span className="truncate text-sm font-semibold text-label">
                          {row.name}
                        </span>
                      </span>
                      {/* Platform first — it's create-only, and this is the one place it's always visible. */}
                      <span className="truncate text-sm text-label-secondary">
                        {[
                          PROVIDERS.find((p) => p.value === row.provider)?.label ?? row.provider,
                          pipeline,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </ScopedLink>
                  </li>
                );
              })}
            </ul>
          )}
        </nav>

        <Can permission={PERMISSIONS.VOICE_CREATE}>
          <div className="shrink-0 border-t border-line p-3">
            <Button
              type="button"
              aria-current={isCreating ? "page" : undefined}
              className={cn(
                "h-9 w-full cursor-pointer rounded-[10px] shadow-none",
                // While drafting, the button reads as the active row — the new
                // assistant has no list entry to highlight yet.
                isCreating && "ring-2 ring-primary/40 ring-offset-1",
              )}
              onClick={onCreate}
            >
              <IconPlus className="size-4" />
              Create assistant
            </Button>
          </div>
        </Can>
      </div>
    </div>
  );
}
