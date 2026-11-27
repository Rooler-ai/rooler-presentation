"use client";

import React from "react";
import { Download } from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import { Can, PERMISSIONS } from "@/shared/rbac";
import { useExportTablesQuery } from "../api/use-exports";
import { useExportStore } from "../model/use-export-store";

export interface ExportButtonProps {
  /** The key of the table to export (e.g. "loads") */
  tableKey: string;
  /** UUIDs of explicitly selected rows */
  selectedRowUuids?: string[];
  /** Optional custom button label */
  label?: string;
  /** Optional variant */
  variant?: "outline" | "default" | "ghost" | "secondary";
  /** Optional size */
  size?: "sm" | "default" | "xs";
  /** Optional className */
  className?: string;
}

/**
 * A reusable button to trigger the export flow for a specific table.
 */
export function ExportButton({
  tableKey,
  selectedRowUuids = [],
  label = "Export",
  variant = "outline",
  className,
}: ExportButtonProps) {
  const { data: tables, isLoading } = useExportTablesQuery();
  const openExport = useExportStore((state) => state.openExport);

  const tableMetadata = tables?.find((t) => t.key === tableKey);
  const isAvailable = Boolean(tableMetadata);

  const handleClick = () => {
    if (!tableMetadata) return;
    openExport(tableMetadata, selectedRowUuids);
  };

  return (
    <Can permission={PERMISSIONS.DATA_EXPORT_CREATE}>
      <Button
        variant={variant}
        className={className}
        disabled={isLoading || !isAvailable}
        onClick={handleClick}
        title={
          !isAvailable && !isLoading ? `Export not supported for table: ${tableKey}` : undefined
        }
      >
        <Download className="me-2 h-4 w-4" />
        {label}
      </Button>
    </Can>
  );
}
