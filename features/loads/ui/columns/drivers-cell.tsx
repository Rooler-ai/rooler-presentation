"use client";

import * as React from "react";

import { CellCopyButton, DriverPageLink, cellActionsOverlayBase } from "@/shared/ui";

import type { LoadRow } from "../../model/load";
import type { LoadColumnActions } from "./types";

interface DriversCellProps {
  row: { original: LoadRow };
  actions: LoadColumnActions;
}

/**
 * The trip crew, primary first, the way the live board prints it: "A / B",
 * every seat linking to its own driver page — on a team load the co-driver is
 * as likely to be the one you want to open.
 */
export const DriversCell = ({ row, actions }: DriversCellProps) => {
  const { drivers, driverNames } = row.original;

  if (!drivers.length) return <span className="text-sm text-muted-foreground">—</span>;

  return (
    <div className="group/cell relative flex w-full max-w-full min-w-0 items-center gap-2 pr-2">
      <span className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
        {drivers.map((driver, index) => (
          <React.Fragment key={driver.uuid || index}>
            {index > 0 ? <span className="shrink-0 text-muted-foreground">/</span> : null}
            {/* EntityLink reserves room for its hover arrow even when invisible —
                between two names that reads as a hole before the "/". So on a
                team row only the LAST link keeps its arrow; the earlier ones
                drop the arrow and its gap. */}
            <DriverPageLink
              driverUuid={driver.uuid}
              name={driver.name}
              className={index < drivers.length - 1 ? "gap-0 [&>svg]:hidden" : undefined}
            />
          </React.Fragment>
        ))}
      </span>
      <div className={cellActionsOverlayBase}>
        <CellCopyButton
          onCopy={(e) => {
            e.stopPropagation();
            void actions.onCopyText(driverNames, "Drivers");
          }}
          ariaLabel="Copy driver names"
        />
      </div>
    </div>
  );
};
