"use client";

import { ListCollapseIcon, ListTreeIcon } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { cn } from "@/shared/lib/cn";

export interface FolderListExpandCollapseToolbarProps {
  onExpandAll: () => void;
  onCollapseAll: () => void;
  className?: string;
}

/**
 * Outline actions to expand or collapse every item in a folder / tree list.
 * Pair with parent-controlled `open` state keyed by item id.
 */
export function FolderListExpandCollapseToolbar({
  onExpandAll,
  onCollapseAll,
  className,
}: FolderListExpandCollapseToolbarProps) {
  return (
    <div
      className={cn("flex flex-wrap gap-2", className)}
      role="toolbar"
      aria-label="Folder list expand and collapse"
    >
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8 gap-2 bg-background font-normal text-foreground shadow-xs"
        onClick={onExpandAll}
      >
        <ListTreeIcon className="size-4 shrink-0" aria-hidden />
        Expand all
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8 gap-2 bg-background font-normal text-foreground shadow-xs"
        onClick={onCollapseAll}
      >
        <ListCollapseIcon className="size-4 shrink-0" aria-hidden />
        Collapse all
      </Button>
    </div>
  );
}
