"use client";

import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { ChevronRight } from "lucide-react";

import { cn } from "@/shared/lib/cn";
import { IconFolder } from "@/shared/ui/icons";

/** Horizontal step per nesting level — also the pitch of the depth rails. */
export const FOLDER_ROW_INDENT = 24;

export interface FolderRowProps extends Omit<ComponentProps<"div">, "children"> {
  name: string;
  /** Quiet line under the name — count, path, who manages it. */
  meta?: ReactNode;
  /** Trailing marker that is always visible (a "System" chip), unlike `actions`. */
  badge?: ReactNode;
  /** Hover / focus-revealed controls, pinned right. */
  actions?: ReactNode;
  /** Nesting depth; rails are drawn for every level above this one. */
  level?: number;
  /** Rows that can open show a chevron; `expanded` rotates it and tints the folder. */
  expandable?: boolean;
  expanded?: boolean;
  loading?: boolean;
}

/**
 * One folder in a list or tree: chevron gutter, folder glyph, name with a
 * quiet meta line, then a badge and hover actions. Nested rows carry a rail
 * per ancestor level so the structure reads even when a parent has scrolled
 * out of view. Plain `div` on purpose — the tree makes it a `treeitem` via
 * `TreeItem asChild`, and `<button>` actions inside stay valid HTML.
 */
export function FolderRow({
  name,
  meta,
  badge,
  actions,
  level = 0,
  expandable = false,
  expanded = false,
  loading = false,
  className,
  style,
  ...rest
}: FolderRowProps) {
  return (
    <div
      {...rest}
      data-level={level}
      style={{ ...style, "--folder-depth": `${level * FOLDER_ROW_INDENT}px` } as CSSProperties}
      className={cn(
        "group relative flex h-11 cursor-default items-center gap-2 pr-2 pl-[calc(12px+var(--folder-depth))] text-sm outline-none select-none",
        "hover:bg-surface-secondary focus-visible:bg-surface-secondary",
        "focus-visible:ring-primary/40 focus-visible:ring-2 focus-visible:ring-inset",
        // Depth rails: one hairline per ancestor level, drawn in the indent
        // gutter at the pitch of the indent itself, so each rail lines up
        // under its parent's chevron column.
        level > 0 &&
          "before:pointer-events-none before:absolute before:inset-y-0 before:left-[19px] before:w-(--folder-depth) before:bg-[repeating-linear-gradient(to_right,var(--color-line)_0_1px,transparent_1px_24px)]",
        className,
      )}
    >
      <span className="flex size-4 shrink-0 items-center justify-center text-label-tertiary">
        {expandable ? (
          <ChevronRight
            className={cn("size-4 transition-transform duration-150", expanded && "rotate-90")}
            aria-hidden
          />
        ) : null}
      </span>
      <IconFolder
        className={cn(
          "size-5 shrink-0 transition-colors",
          expanded ? "text-primary" : "text-label-secondary",
          loading && "animate-pulse",
        )}
        aria-hidden
      />
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
        <span className="truncate font-medium text-label">{name}</span>
        {meta ? (
          <span className="hidden min-w-0 truncate text-xs text-label-tertiary sm:inline">
            {meta}
          </span>
        ) : null}
      </span>
      {badge}
      {actions ? (
        <span className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 focus-within:opacity-100">
          {actions}
        </span>
      ) : null}
    </div>
  );
}
