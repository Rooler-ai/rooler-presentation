"use client";

import { Fragment } from "react";

import {
  CellCopyButton,
  DriverContractIndicator,
  DriverPageLink,
  cellActionsOverlayBase,
} from "@/shared/ui";
import { useIsDataGridSpreadsheetCell } from "@/shared/ui/data-grid-table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";
import {
  getDriverContractIndicatorLabel,
  getDriverContractIndicatorText,
} from "@/shared/lib/driver-contract-indicators";

import type { Dispatch } from "../../model/dispatch";
import type { ColumnActions } from "./types";

interface DriversCellProps {
  row: { original: Dispatch };
  actions: ColumnActions;
}

/**
 * Per-driver links (FRONTEND-126): a team row links EACH name to its own
 * driver page — the old single link over the combined "A / B" string sent
 * both drivers to the primary's page.
 */
const DriverLinks = ({ row }: { row: Dispatch }) => (
  <span className="flex min-w-0 items-center gap-1 overflow-hidden">
    {row.driverRefs.map((driver, index) => (
      <Fragment key={driver.uuid}>
        {index > 0 ? <span className="shrink-0 text-muted-foreground">/</span> : null}
        {/* EntityLink reserves room for its hover arrow even when invisible —
            between two names that reads as a hole before the "/". So on a team
            row only the LAST link keeps its arrow; the earlier ones drop the
            arrow and its gap. */}
        <DriverPageLink
          driverUuid={driver.uuid}
          name={driver.name}
          className={index < row.driverRefs.length - 1 ? "gap-0 [&>svg]:hidden" : undefined}
        />
      </Fragment>
    ))}
  </span>
);

export const DriversCell = ({ row, actions }: DriversCellProps) => {
  const {
    drivers,
    driversPhone,
    truckNumber,
    trailerNumber,
    primaryDriverContractType,
    primaryDriverHasContract,
  } = row.original;

  const isSpreadsheetCell = useIsDataGridSpreadsheetCell();
  const hasData = row.original.driverRefs.length > 0;
  if (!hasData) return null;

  // Sheet variant: no contract chip and no hover copy overlay — neither fits
  // a 34px sheet row. The contract type rides as the same abbreviation the
  // chip uses, in parens before the name (primary driver's contract).
  if (isSpreadsheetCell) {
    const contractAbbr = primaryDriverHasContract
      ? getDriverContractIndicatorText(primaryDriverContractType)
      : null;
    return (
      <span className="flex min-w-0 items-center gap-1 overflow-hidden">
        {contractAbbr ? (
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="shrink-0 text-muted-foreground">({contractAbbr})</span>
              </TooltipTrigger>
              <TooltipContent>
                {getDriverContractIndicatorLabel(primaryDriverContractType)}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : null}
        <DriverLinks row={row.original} />
      </span>
    );
  }

  const handleCopyDriverDetails = () => {
    const details = [
      `Driver Name: ${drivers || "N/A"}`,
      `Phone Number: ${driversPhone || "N/A"}`,
      `Truck Number: ${truckNumber || "N/A"}`,
      `Trailer Number: ${trailerNumber || "N/A"}`,
    ].join("\n");
    void actions.onCopyText(details, "Driver details");
  };

  return (
    <div className="group/cell relative flex min-w-0 w-full max-w-full items-center gap-2 pr-2">
      <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
        <DriverContractIndicator
          contractType={primaryDriverContractType}
          hasActiveContract={primaryDriverHasContract}
        />
        <DriverLinks row={row.original} />
      </div>
      <div className={cellActionsOverlayBase}>
        <CellCopyButton
          onCopy={(e) => {
            e.stopPropagation();
            handleCopyDriverDetails();
          }}
          ariaLabel="Copy driver details"
        />
      </div>
    </div>
  );
};
