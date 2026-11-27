"use client";

import { Download } from "lucide-react";
import { Button } from "@/shared/ui/components/button";

import { cn } from "@/shared/lib/cn";
import { ExportCountBadge } from "./export-count-badge";

export interface TableExportIconButtonProps {
  onClick: () => void;
  disabled?: boolean;
  title?: string;
  /**
   * Render the icon beside a visible label instead of icon-only. Opt-in per table: most
   * screens' Figma shows the bare icon, Batch history spells "Export" out.
   */
  label?: string;
  /** Override the default 32px square (the design-refresh `bar` toolbar uses 36px). */
  className?: string;
  /**
   * Rows the export is scoped to — shown as the toolbar's corner count badge
   * (same one the Filter / Sort buttons wear). Hidden at 0.
   */
  badgeCount?: number;
}

export function TableExportIconButton({
  onClick,
  disabled = false,
  title = "Export table",
  label,
  className,
  badgeCount = 0,
}: TableExportIconButtonProps) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn(
        "relative h-8 shrink-0",
        label ? "gap-1.5 px-3 text-sm font-medium" : "w-8 p-0",
        className,
      )}
      disabled={disabled}
      onClick={onClick}
      title={title}
      // The label already names the button; a redundant aria-label would shadow it.
      aria-label={label ? undefined : title}
    >
      <Download className="h-4 w-4" />
      {label}
      <ExportCountBadge count={badgeCount} />
    </Button>
  );
}
