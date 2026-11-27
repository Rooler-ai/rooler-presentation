"use client";

import * as React from "react";
import { VscLayoutSidebarRight } from "react-icons/vsc";

import { Button } from "@/shared/ui/components/button";
import { cn } from "@/shared/lib/cn";

import { cellActionButtonBase, cellActionsOverlayBase } from "./cell-action-styles";
import { CellCopyButton } from "./cell-copy-button";

export interface CellActionsProps {
  /**
   * Click handler for the "Open" button. Receives the original event so the
   * caller can stop propagation when the surrounding row is also clickable.
   */
  onOpen: (event: React.MouseEvent) => void;
  /** Aria-label for the Open button — e.g. `"Open driver details"`. */
  openAriaLabel: string;
  /**
   * When provided, renders a copy icon-button before the Open button.
   * Caller is responsible for `e.stopPropagation()` if needed.
   */
  onCopy?: (event: React.MouseEvent) => void;
  /** Aria-label for the Copy button — e.g. `"Copy driver details"`. */
  copyAriaLabel?: string;
  /** Override the default hover-only opacity wrapper (rare). */
  className?: string;
}

/**
 * Reusable cell action cluster — Copy (optional) + Open buttons.
 *
 * Anchored to the right side of the host cell (vertically centered) so the
 * buttons stay visible at any column width. Host element MUST be `relative`
 * and declare the named group `group/cell` — named scope is required because
 * the data-grid row already exposes an unnamed `group` (see `dataGridRowBase`)
 * and we don't want row-hover to trigger the actions.
 *
 *   <div className="group/cell relative flex w-full items-center pr-2">
 *     <span className="truncate">...</span>
 *     <CellActions onOpen={handleOpen} openAriaLabel="Open driver details" />
 *   </div>
 *
 * Both Copy and Open share a single style (`cellActionButtonBase`) so the
 * cluster stays compact and visually consistent across all tables.
 *
 * Buttons stop event propagation by default so clicking them never triggers
 * the surrounding row click handler.
 */
export const CellActions = ({
  onOpen,
  openAriaLabel,
  onCopy,
  copyAriaLabel,
  className,
}: CellActionsProps) => {
  const handleOpenClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    onOpen(event);
  };

  return (
    <div className={cn(cellActionsOverlayBase, className)}>
      {onCopy && copyAriaLabel ? (
        <CellCopyButton onCopy={onCopy} ariaLabel={copyAriaLabel} />
      ) : null}
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className={cn(cellActionButtonBase, "px-2")}
        aria-label={openAriaLabel}
        onClick={handleOpenClick}
      >
        <VscLayoutSidebarRight className="mr-1 h-3 w-3" aria-hidden />
        <span className="text-xs">Open</span>
      </Button>
    </div>
  );
};
