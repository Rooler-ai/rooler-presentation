"use client";

import * as React from "react";

import { CellActions } from "@/shared/ui";

import type { LoadRow } from "../../model/load";
import type { LoadColumnActions } from "./types";

interface BrokerCellProps {
  row: { original: LoadRow };
  actions: LoadColumnActions;
}

export const BrokerCell = ({ row, actions }: BrokerCellProps) => {
  const { brokerName, brokerId } = row.original;
  const hasData = Boolean(brokerName && brokerName.trim() !== "" && brokerId);

  const handleOpen = () => {
    actions.onOpenBroker(brokerId);
  };

  return (
    <div className="group/cell relative flex w-full items-center justify-between pr-2">
      <span className="truncate text-sm">{brokerName}</span>
      {hasData ? <CellActions onOpen={handleOpen} openAriaLabel="Open broker details" /> : null}
    </div>
  );
};
