import React from "react";
import { ChevronDown, Download, X } from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { cn } from "@/shared/lib/cn";
import {
  tableDropdownMenuContentClassName,
  tableDropdownMenuContentProps,
  tableDropdownMenuItemIconClassName,
  tableSelectionTriggerClassName,
  tableSelectionTriggerSegmentClassName,
} from "./table-dropdown-menu";

export interface BulkActionItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}

export interface BulkActionsDropdownProps {
  /** The count of selected items */
  selectedCount: number;
  /** Clears row selection */
  onClearSelection?: () => void;
  /** Export selected rows. Hidden when undefined. */
  onExport?: () => void;
  /** Whether export actions are disabled */
  isExportDisabled?: boolean;
  /** Additional custom action items to render in the dropdown */
  customActions?: BulkActionItem[];
}

export function BulkActionsDropdown({
  selectedCount,
  onClearSelection,
  onExport,
  isExportDisabled = false,
  customActions = [],
}: BulkActionsDropdownProps) {
  if (selectedCount === 0) return null;

  const selectedLabel = selectedCount === 1 ? "1 selected" : `${selectedCount} selected`;

  const handleClearClick = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    onClearSelection?.();
  };

  return (
    <div className={tableSelectionTriggerClassName}>
      {onClearSelection ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn(tableSelectionTriggerSegmentClassName, "w-7")}
          onClick={handleClearClick}
          aria-label="Clear selection"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </Button>
      ) : null}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={cn(
              tableSelectionTriggerSegmentClassName,
              "gap-1.5 px-2.5 pr-2 text-xs font-medium",
              onClearSelection && "border-l border-primary/20",
            )}
            aria-label={`${selectedLabel}, open bulk actions`}
          >
            {selectedLabel}
            <ChevronDown className="h-3.5 w-3.5 opacity-70" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          {...tableDropdownMenuContentProps}
          className={tableDropdownMenuContentClassName}
        >
          {onExport ? (
            <DropdownMenuItem disabled={isExportDisabled} onSelect={onExport}>
              <Download className={tableDropdownMenuItemIconClassName} aria-hidden />
              Export
            </DropdownMenuItem>
          ) : null}

          {customActions.map((action) => (
            <DropdownMenuItem key={action.key} disabled={action.disabled} onSelect={action.onClick}>
              {action.icon}
              {action.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
