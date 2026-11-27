import type { ComponentType, ReactNode } from "react";

import { IconCheckCircle } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

/**
 * Figma "Status" pill geometry on task lines / ActivityCards (h-24, radius 10,
 * 12px side padding) — wider than the compact table chip the default renders.
 * `StatusSelector variant="pill"` shares it so a table's read-only badge and
 * its editable trigger sit on the same outline.
 */
export const outlineStatusBadgeWideClass = "rounded-[10px] px-3";

export interface OutlineStatusBadgeProps {
  /** Usually the status word; a node when it must clamp (a `TruncatedText` in a narrow cell). */
  label: ReactNode;
  /** Figma task-line / ActivityCard geometry (`outlineStatusBadgeWideClass`) instead of the compact chip. */
  wide?: boolean;
  /** Text + icon color classes (the pill stays white with a neutral border). */
  className?: string;
  /**
   * Trailing status icon, inheriting the label's colour — the AR batch-status
   * chip's language (clock while pending, send once out, check when settled).
   */
  icon?: ComponentType<{ className?: string }>;
  /** Shorthand for `icon={IconCheckCircle}` — the "done" states (Paid / Settled / Completed). */
  showCheck?: boolean;
}

/**
 * Outline status pill (Figma qACvR0s9rEd08qvY9jio0m "Status" component): white
 * background, neutral border, 12px medium status-colored label, and an optional
 * trailing icon in the same colour.
 *
 * Started life inside AP as `ApStatusBadge`; lifted here once the AR loads
 * picker needed the same pill, since it carries no domain of its own — the
 * caller supplies the label, colour class and icon from its own status config.
 */
export function OutlineStatusBadge({
  label,
  wide = false,
  className,
  icon,
  showCheck = false,
}: OutlineStatusBadgeProps) {
  const Icon = icon ?? (showCheck ? IconCheckCircle : null);

  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-lg border border-line bg-surface px-1.5 text-xs font-medium whitespace-nowrap",
        wide && outlineStatusBadgeWideClass,
        className,
      )}
    >
      {label}
      {Icon ? <Icon className="size-3.5 shrink-0" /> : null}
    </span>
  );
}
