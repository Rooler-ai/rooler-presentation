"use client";

import * as React from "react";

import { Badge } from "@/shared/ui/components/badge";
import { cn } from "@/shared/lib/cn";
import { CellCopyButton, cellActionsOverlayBase } from "@/shared/ui";

import type { LoadRow } from "../../model/load";
import type { LoadColumnActions } from "./types";

interface LoadNumberCellProps {
  row: { original: LoadRow };
  actions: LoadColumnActions;
}

/**
 * Broker reference over the company load id.
 *
 * `load_number` is nullable — a load booked outside a broker portal has none —
 * so `internal_id` is the identifier that is always there, and it becomes the
 * link when the broker reference is missing.
 *
 * The old team/lane load colouring is gone with `is_team_load` / `is_lane_load`:
 * the list row no longer carries them, and colouring off `drivers.length` would
 * mislabel a lane load as a plain one.
 */
export const LoadNumberCell = ({ row, actions }: LoadNumberCellProps) => {
  const { loadNumber, internalId, uuid, isOnHold } = row.original;
  const label = loadNumber.trim() || internalId.trim();
  const hasData = Boolean(label);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    void actions.onCopyText(label, "Load number");
  };

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    actions.onOpenLoad(uuid);
  };

  return (
    <div className="group/cell relative flex w-full items-center pr-2">
      <div className="mr-2 flex min-w-0 flex-1 items-center gap-2">
        {isOnHold ? (
          <Badge
            variant="outline"
            className="h-5 border-amber-500/30 bg-amber-500/10 px-1.5 text-[10px] text-amber-700 dark:text-amber-400"
          >
            HOLD
          </Badge>
        ) : null}
        <div className="flex min-w-0 flex-col leading-tight">
          {/* The load number itself is the link (project convention) — no hover
              "Open" button. */}
          {hasData ? (
            <button
              type="button"
              onClick={handleOpen}
              className={cn("block truncate text-left font-medium text-primary hover:underline")}
            >
              {label}
            </button>
          ) : (
            <span className="truncate font-medium text-muted-foreground">—</span>
          )}
          {loadNumber.trim() && internalId.trim() ? (
            <span className="truncate text-xs text-label-tertiary">{internalId}</span>
          ) : null}
        </div>
      </div>
      {hasData ? (
        <div className={cellActionsOverlayBase}>
          <CellCopyButton onCopy={handleCopy} ariaLabel="Copy load number" />
        </div>
      ) : null}
    </div>
  );
};
