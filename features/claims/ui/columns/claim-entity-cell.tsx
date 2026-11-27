"use client";

import React from "react";
import { CellActions } from "@/shared/ui";

interface ClaimEntityCellProps {
  label: string;
  uuid: string | null | undefined;
  onOpen: (uuid: string) => void;
  openAriaLabel: string;
}

export const ClaimEntityCell = ({ label, uuid, onOpen, openAriaLabel }: ClaimEntityCellProps) => {
  if (!uuid) {
    return <span className="text-sm truncate">{label.trim() || "—"}</span>;
  }

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    onOpen(uuid);
  };

  return (
    <div className="group/cell relative flex w-full items-center justify-between pr-2">
      <span className="text-sm truncate flex-1">{label || ""}</span>
      <CellActions onOpen={handleOpen} openAriaLabel={openAriaLabel} />
    </div>
  );
};
