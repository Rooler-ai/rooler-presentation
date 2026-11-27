"use client";

import { cn } from "@/shared/lib/cn";

import { workspaceTabsFor, type WorkspaceTabId } from "../model/workspace-tabs";

/**
 * Underline tabs on the pane's own band — deliberately quieter than the pill
 * tabs used for top-level section navigation, so the two levels read as parent
 * and child instead of competing.
 */
export function WorkspaceTabBar({
  active,
  onChange,
  isCreating = false,
  className,
}: {
  active: WorkspaceTabId;
  onChange: (next: WorkspaceTabId) => void;
  isCreating?: boolean;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label="Assistant sections"
      className={cn("flex items-center gap-1 border-b border-line px-4", className)}
    >
      {workspaceTabsFor(isCreating).map((tab) => {
        const Icon = tab.icon;
        const isActive = tab.id === active;

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              "-mb-px flex cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm transition-colors outline-none",
              "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
              isActive
                ? "border-primary font-medium text-label"
                : "border-transparent text-label-secondary hover:text-label",
            )}
          >
            <Icon className="size-4 shrink-0" />
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
