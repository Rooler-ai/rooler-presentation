"use client";

import * as React from "react";

import { cn } from "@/shared/lib/cn";
import { CellActions } from "@/shared/ui";
import { useIsDataGridSpreadsheetCell } from "@/shared/ui/data-grid-table";

import type { Dispatch } from "../../model/dispatch";
import type { ColumnActions } from "./types";

interface LoadNumberCellProps {
  row: { original: Dispatch };
  actions: ColumnActions;
}

export const LoadNumberCell = ({ row, actions }: LoadNumberCellProps) => {
  const { loadNumber, loadId, isTeamLoad, isLaneLoad } = row.original;
  const hasData = Boolean(loadNumber && loadNumber.trim() !== "");

  const getLoadColor = () => {
    if (isTeamLoad && isLaneLoad) return "text-red-600";
    if (isTeamLoad) return "text-emerald-600";
    if (isLaneLoad) return "text-yellow-600";
    return "";
  };

  const handleCopyLoadNumber = () => {
    void actions.onCopyText(loadNumber, "Load number");
  };

  const handleOpen = (e: React.MouseEvent) => {
    if (!hasData) return;
    e.stopPropagation();
    actions.onOpenLoad(loadId);
  };

  const isSpreadsheetCell = useIsDataGridSpreadsheetCell();

  // FRONTEND-124: the sheet's answer to "editable load details" is navigation,
  // not inline editing — the number is a link into the load's page, where the
  // details are actually editable. Compact underlined number only; the grid's
  // hover CellActions have no room in a 34px sheet row.
  if (isSpreadsheetCell) {
    if (!hasData) return null;
    return (
      <button
        type="button"
        aria-label="Open load details"
        onClick={handleOpen}
        className={cn(
          "max-w-full cursor-pointer truncate text-left font-medium text-primary underline [text-underline-position:from-font]",
          getLoadColor(),
        )}
      >
        {loadNumber}
      </button>
    );
  }

  return (
    <div
      className={cn(
        "group/cell relative flex w-full items-center justify-between pr-2 rounded-md transition-colors duration-75",
        hasData && "cursor-pointer hover:bg-accent/40",
      )}
      onClick={handleOpen}
    >
      <div className={cn("font-medium min-w-0 flex-1 mr-2", getLoadColor())}>{loadNumber}</div>
      {hasData ? (
        <CellActions
          onOpen={handleOpen}
          openAriaLabel="Open load details"
          onCopy={handleCopyLoadNumber}
          copyAriaLabel="Copy load number"
        />
      ) : null}
    </div>
  );
};
