import React from "react";
import { X } from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import { cn } from "@/shared/lib/cn";

export type BulkActionTone = "primary" | "success" | "destructive";

export interface BulkActionButtonProps {
  /** Number of selected rows; the control hides itself when 0. */
  selectedCount: number;
  /** Clears the row selection (renders the leading ✕ segment when provided). */
  onClearSelection?: () => void;
  /** Action verb shown on the button, e.g. "Attach" / "Detach". */
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  /** Colour tone of the pill. Defaults to the primary (brand) tone. */
  tone?: BulkActionTone;
}

const toneClasses: Record<BulkActionTone, { container: string; segment: string }> = {
  primary: {
    container: "border-primary/20 bg-primary/10 text-primary",
    segment: "text-primary hover:bg-primary/15 hover:text-primary",
  },
  success: {
    container: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    segment:
      "text-emerald-700 hover:bg-emerald-500/15 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-400",
  },
  destructive: {
    container: "border-destructive/30 bg-destructive/10 text-destructive",
    segment: "text-destructive hover:bg-destructive/15 hover:text-destructive",
  },
};

/**
 * Single-action variant of the bulk-selection control: a coloured pill with an
 * optional ✕ (clear selection) segment and one direct action button carrying
 * the selected count — no dropdown. Use when the selection has exactly one
 * meaningful action (e.g. Attach / Detach).
 */
export function BulkActionButton({
  selectedCount,
  onClearSelection,
  label,
  icon,
  onClick,
  disabled = false,
  tone = "primary",
}: BulkActionButtonProps) {
  if (selectedCount === 0) return null;

  const t = toneClasses[tone];

  const handleClear = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    onClearSelection?.();
  };

  const segmentBase =
    "h-8 shrink-0 rounded-none border-0 bg-transparent shadow-none focus-visible:ring-0";

  return (
    <div
      className={cn(
        "flex h-8 shrink-0 items-center overflow-hidden rounded-md border",
        t.container,
      )}
    >
      {onClearSelection ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn(segmentBase, "w-7", t.segment)}
          onClick={handleClear}
          aria-label="Clear selection"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </Button>
      ) : null}

      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={disabled}
        onClick={onClick}
        className={cn(
          segmentBase,
          "gap-1.5 px-2.5 text-xs font-medium",
          t.segment,
          onClearSelection && "border-l border-current/20",
        )}
      >
        {icon}
        {label}
        <span className="rounded-full bg-background/50 px-1.5 text-[11px] tabular-nums">
          {selectedCount}
        </span>
      </Button>
    </div>
  );
}
