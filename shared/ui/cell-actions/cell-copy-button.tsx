"use client";

import * as React from "react";
import { Copy } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { cn } from "@/shared/lib/cn";

import { cellActionButtonBase } from "./cell-action-styles";

export interface CellCopyButtonProps {
  /** Click handler that performs the copy. Receives the original event. */
  onCopy: (event: React.MouseEvent) => void;
  /** Aria/title label, e.g. `"Copy phone number"`. */
  ariaLabel: string;
  /** Optional extra classes (positioning overrides etc.). */
  className?: string;
}

/**
 * Standalone copy icon-button matching the visual style of `<CellActions>`.
 * Use whenever a cell needs only a copy affordance and no "Open" button —
 * keeps button styling identical across every table.
 *
 * Caller is responsible for placing it inside an opacity-controlled wrapper
 * if hover-reveal behaviour is desired.
 */
export const CellCopyButton = ({
  onCopy,
  ariaLabel,
  className,
}: CellCopyButtonProps) => {
  const handleClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    onCopy(event);
  };

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      className={cn(cellActionButtonBase, "w-6 justify-center px-0", className)}
      aria-label={ariaLabel}
      title={ariaLabel}
      onClick={handleClick}
    >
      <Copy className="h-3 w-3" aria-hidden />
    </Button>
  );
};
