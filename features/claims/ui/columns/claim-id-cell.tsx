"use client";

import React from "react";
import { toast } from "sonner";
import { CellActions } from "@/shared/ui";

interface ClaimIdCellProps {
  claimId: string;
  uuid: string;
  onOpen: (uuid: string) => void;
}

export const ClaimIdCell = ({ claimId, uuid, onOpen }: ClaimIdCellProps) => {
  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(claimId);
    toast.success("Claim ID copied to clipboard");
  };

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    onOpen(uuid);
  };

  return (
    <div className="group/cell relative flex w-full items-center justify-between pr-2">
      <span className="text-sm font-medium truncate flex-1">{claimId}</span>
      <CellActions
        onOpen={handleOpen}
        openAriaLabel="Open claim details"
        onCopy={handleCopy}
        copyAriaLabel="Copy claim ID"
      />
    </div>
  );
};
