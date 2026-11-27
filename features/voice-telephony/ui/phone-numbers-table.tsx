"use client";
import { getApiErrorMessage } from "@/shared/lib/errors";

import { useCallback, useMemo, useState } from "react";
import { Star, Trash2 } from "lucide-react";
import { companyColumn, ConfirmDialog, showErrorToast, showSuccessToast } from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { cn } from "@/shared/lib/cn";

import { usePhoneNumbersQuery } from "../hooks/use-phone-numbers-query";
import {
  useDeletePhoneNumberMutation,
  useUpdatePhoneNumberMutation,
} from "../hooks/use-phone-number-mutations";
import type { PhoneNumberRow } from "../model/phone-number-row";

export interface PhoneNumbersTableProps {
  /** Right-side slot for the primary action button (Import number). */
  actions?: React.ReactNode;
  /** Left-side slot — used to inline the parent's telephony tabs. */
  toolbarLeft?: React.ReactNode;
}

export function PhoneNumbersTable({ actions, toolbarLeft }: PhoneNumbersTableProps) {
  const { rows, isLoading } = usePhoneNumbersQuery();
  const updateMutation = useUpdatePhoneNumberMutation();
  const deleteMutation = useDeletePhoneNumberMutation();
  const canUpdate = useCan(PERMISSIONS.VOICE_UPDATE);
  const canDelete = useCan(PERMISSIONS.VOICE_DELETE);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleSetDefault = useCallback(
    (uuid: string) => {
      updateMutation.mutate(
        { uuid, data: { is_default: true } },
        {
          onSuccess: () => showSuccessToast("Default number updated"),
          onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to update")),
        },
      );
    },
    [updateMutation],
  );

  const handleDelete = useCallback(() => {
    if (!confirmDeleteId) return;
    const uuid = confirmDeleteId;
    setConfirmDeleteId(null);
    deleteMutation.mutate(uuid, {
      onSuccess: () => showSuccessToast("Number removed"),
      onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to remove")),
    });
  }, [confirmDeleteId, deleteMutation]);

  const columns = useMemo<ColumnDef<PhoneNumberRow>[]>(
    () => [
      {
        id: "name",
        header: "Name",
        accessorKey: "name",
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">{row.original.name}</span>
            {row.original.isDefault ? (
              <Badge variant="secondary" className="text-[10px]">
                Default
              </Badge>
            ) : null}
          </div>
        ),
        size: 200,
      },
      {
        id: "e164",
        header: "Number",
        accessorKey: "e164",
        cell: ({ row }) => <span className="font-mono text-sm">{row.original.e164}</span>,
        size: 150,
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
        size: 100,
      },
      {
        id: "ownership",
        header: "Ownership",
        accessorKey: "ownership",
        cell: ({ row }) => <span className="text-sm">{row.original.ownership}</span>,
        size: 130,
      },
      // Always shown, not only under several companies: "Organization" vs a
      // company is what an org-wide line is, whatever the selection.
      companyColumn<PhoneNumberRow>((row) => row.company, {
        header: "Owned by",
        empty: "organization",
      }),
      {
        id: "direction",
        header: "Direction",
        accessorKey: "direction",
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">{row.original.direction}</span>
        ),
        size: 130,
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-0.5">
            {canUpdate ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={row.original.isDefault || updateMutation.isPending}
                    className={cn(
                      "h-7 w-7 text-muted-foreground",
                      row.original.isDefault && "text-amber-500",
                    )}
                    onClick={() => handleSetDefault(row.original.id)}
                    aria-label="Set as default"
                  >
                    <Star
                      className="h-4 w-4"
                      fill={row.original.isDefault ? "currentColor" : "none"}
                    />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {row.original.isDefault ? "Default" : "Set as default"}
                </TooltipContent>
              </Tooltip>
            ) : null}
            {canDelete ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    onClick={() => setConfirmDeleteId(row.original.id)}
                    aria-label="Remove number"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Remove</TooltipContent>
              </Tooltip>
            ) : null}
          </div>
        ),
        size: 90,
      },
    ],
    [handleSetDefault, updateMutation.isPending, canUpdate, canDelete],
  );

  return (
    <>
      <DataGridTable
        tableId="voice-phone-numbers"
        columns={columns}
        data={rows}
        isLoading={isLoading}
        title="Phone numbers"
        flushToolbar
        actions={toolbarLeft}
        renderToolbarAfterSettings={actions}
      />
      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        onOpenChange={(next) => {
          if (!next) setConfirmDeleteId(null);
        }}
        title="Remove this number?"
        description="Historical calls that used this number are preserved. Future dials will fall back to the default number."
        confirmLabel="Remove"
        onConfirm={handleDelete}
      />
    </>
  );
}
