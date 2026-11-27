"use client";
import { getApiErrorMessage } from "@/shared/lib/errors";

import { useCallback, useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { companyColumn, ConfirmDialog, showErrorToast, showSuccessToast } from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import { useTrunksQuery } from "../hooks/use-trunks-query";
import { useDeleteTrunkMutation } from "../hooks/use-trunk-mutations";
import type { TrunkRow } from "../model/trunk-row";

export interface TrunksTableProps {
  actions?: React.ReactNode;
  toolbarLeft?: React.ReactNode;
}

export function TrunksTable({ actions, toolbarLeft }: TrunksTableProps) {
  const { rows, isLoading } = useTrunksQuery();
  const deleteMutation = useDeleteTrunkMutation();
  const canDelete = useCan(PERMISSIONS.VOICE_DELETE);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleDelete = useCallback(() => {
    if (!confirmDeleteId) return;
    const uuid = confirmDeleteId;
    setConfirmDeleteId(null);
    deleteMutation.mutate(uuid, {
      onSuccess: () => showSuccessToast("Trunk removed"),
      onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to remove trunk")),
    });
  }, [confirmDeleteId, deleteMutation]);

  const columns = useMemo<ColumnDef<TrunkRow>[]>(
    () => [
      {
        id: "name",
        header: "Name",
        accessorKey: "name",
        cell: ({ row }) => <span className="text-sm font-medium">{row.original.name}</span>,
        size: 200,
      },
      {
        id: "provider",
        header: "Provider",
        accessorKey: "provider",
        cell: ({ row }) => (
          <Badge variant="outline" className="uppercase text-[10px]">
            {row.original.provider}
          </Badge>
        ),
        size: 110,
      },
      {
        id: "kind",
        header: "Kind",
        accessorKey: "kind",
        cell: ({ row }) => <span className="text-sm capitalize">{row.original.kind}</span>,
        size: 110,
      },
      {
        id: "address",
        header: "SIP address",
        accessorKey: "address",
        cell: ({ row }) => <span className="font-mono text-xs">{row.original.address}</span>,
        size: 260,
      },
      {
        id: "numbersCount",
        header: "Numbers",
        accessorKey: "numbersCount",
        cell: ({ row }) => (
          <span className="text-sm tabular-nums">{row.original.numbersCount}</span>
        ),
        size: 100,
      },
      {
        id: "ownership",
        header: "Ownership",
        accessorKey: "ownership",
        cell: ({ row }) => <span className="text-sm">{row.original.ownership}</span>,
        size: 120,
      },
      // Always shown, not only under several companies: "Organization" vs a
      // company is what an org-wide line is, whatever the selection.
      companyColumn<TrunkRow>((row) => row.company, {
        header: "Owned by",
        empty: "organization",
      }),
      {
        id: "actions",
        header: "",
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) =>
          canDelete ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-destructive"
                  onClick={() => setConfirmDeleteId(row.original.id)}
                  aria-label="Delete trunk"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Delete</TooltipContent>
            </Tooltip>
          ) : null,
        size: 60,
      },
    ],
    [canDelete],
  );

  return (
    <>
      <DataGridTable
        tableId="voice-trunks"
        columns={columns}
        data={rows}
        isLoading={isLoading}
        title="SIP trunks"
        flushToolbar
        actions={toolbarLeft}
        renderToolbarAfterSettings={actions}
      />
      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        onOpenChange={(next) => {
          if (!next) setConfirmDeleteId(null);
        }}
        title="Delete this trunk?"
        description="The trunk is removed from the provider and from Rooler. Numbers attached to this trunk will need to be re-registered."
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />
    </>
  );
}
