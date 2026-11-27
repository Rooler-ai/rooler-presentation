"use client";

import * as React from "react";

import { EntityLinkButton } from "@/shared/ui";

import type { Dispatch } from "../../model/dispatch";
import type { ColumnActions } from "./types";

interface TrailerCellProps {
  row: { original: Dispatch };
  actions: ColumnActions;
}

export const TrailerCell = ({ row, actions }: TrailerCellProps) => {
  const { trailerNumber, trailerId } = row.original;
  const hasData = Boolean(trailerNumber && trailerNumber.trim() !== "");

  if (!hasData) {
    return <span className="min-w-0 flex-1 truncate text-sm">{trailerNumber}</span>;
  }

  // Same pattern as TruckCell: the number itself links to the trailer detail
  // page, instead of a hover-revealed CellActions "Open" on the cell edge.
  return (
    <EntityLinkButton
      onClick={(e) => {
        e.stopPropagation();
        actions.onOpenTrailer(trailerId);
      }}
      ariaLabel="Open trailer details"
    >
      {trailerNumber}
    </EntityLinkButton>
  );
};
