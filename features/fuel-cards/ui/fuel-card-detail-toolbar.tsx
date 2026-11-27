"use client";
import { getApiErrorMessage } from "@/shared/lib/errors";

import { useState } from "react";
import { Ban, ChevronDown } from "lucide-react";

import type { FuelCardRead, FuelCardStatus } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconArrowNarrowLeft, IconEdit02, IconShare06, IconTrash01 } from "@/shared/ui/icons";
import { showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { useUpdateFuelCardMutation } from "../hooks/use-fuel-card-mutations";
import { FUEL_CARD_STATUS_LABELS, FUEL_CARD_STATUS_VALUES } from "../model/labels";

export interface FuelCardDetailToolbarProps {
  card: FuelCardRead;
  onBack: () => void;
  onReassign: () => void;
  onTakeBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

const actionButtonClassName = "h-9 gap-1.5 rounded-[10px] border-line px-3 shadow-none";

/**
 * Card detail header (Figma 1083:70794): back + nickname on the left; status
 * changer, holder actions and the edit/delete pair on the right.
 */
export function FuelCardDetailToolbar({
  card,
  onBack,
  onReassign,
  onTakeBack,
  onEdit,
  onDelete,
}: FuelCardDetailToolbarProps) {
  const updateMutation = useUpdateFuelCardMutation();
  const [statusOpen, setStatusOpen] = useState(false);
  // Status, holder moves and edit all PATCH the card; delete is its own right.
  const canUpdate = useCan(PERMISSIONS.FUEL_CARD_UPDATE);

  const title = card.nickname?.trim() || `•••• ${card.last4 ?? card.card_number.slice(-4)}`;
  const hasHolder = Boolean(card.assigned_to);

  const changeStatus = (status: FuelCardStatus) => {
    if (status === card.status) return;
    updateMutation.mutate(
      { cardUuid: card.uuid, data: { status } },
      {
        onSuccess: () => showSuccessToast(`Card marked ${FUEL_CARD_STATUS_LABELS[status]}`),
        onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to update the card")),
      },
    );
  };

  return (
    <header className="flex shrink-0 items-center justify-between border-b border-line bg-surface px-4 py-3">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to cards"
          className="shrink-0 cursor-pointer text-label"
        >
          <IconArrowNarrowLeft className="size-6" aria-hidden />
        </button>
        <h1 className="truncate text-xl leading-8 font-medium text-label">{title}</h1>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {/* Status split button — the label is the current status, the chevron
            opens the rest of the lifecycle. */}
        <DropdownMenu open={statusOpen} onOpenChange={setStatusOpen}>
          <div className="flex h-9 items-center overflow-hidden rounded-[10px] border border-line bg-surface">
            <span className="px-3 text-sm font-medium text-label">
              {FUEL_CARD_STATUS_LABELS[card.status] ?? card.status}
            </span>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Change card status"
                disabled={!canUpdate || updateMutation.isPending}
                className="flex h-full w-9 cursor-pointer items-center justify-center border-l border-line disabled:opacity-60"
              >
                <ChevronDown className="size-4 text-label" aria-hidden />
              </button>
            </DropdownMenuTrigger>
          </div>
          <DropdownMenuContent align="end" className="w-40">
            {FUEL_CARD_STATUS_VALUES.map((status) => (
              <DropdownMenuItem
                key={status}
                onSelect={() => changeStatus(status)}
                className={cn(status === card.status && "font-semibold")}
              >
                {FUEL_CARD_STATUS_LABELS[status]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          variant="outline"
          className={actionButtonClassName}
          onClick={onReassign}
          disabled={!canUpdate}
        >
          <IconShare06 className="size-4" aria-hidden />
          Reassign
        </Button>
        <Button
          variant="outline"
          className={actionButtonClassName}
          onClick={onTakeBack}
          disabled={!canUpdate || !hasHolder}
          title={hasHolder ? undefined : "Nobody is holding this card"}
        >
          <Ban className="size-4" aria-hidden />
          Take back
        </Button>
        <Can permission={PERMISSIONS.FUEL_CARD_UPDATE}>
          <Button
            variant="outline"
            className={cn(actionButtonClassName, "px-3")}
            onClick={onEdit}
            aria-label="Edit card"
          >
            <IconEdit02 className="size-4" aria-hidden />
          </Button>
        </Can>
        <Can permission={PERMISSIONS.FUEL_CARD_DELETE}>
          <Button
            variant="outline"
            className={cn(actionButtonClassName, "px-3")}
            onClick={onDelete}
            aria-label="Delete card"
          >
            <IconTrash01 className="size-4" aria-hidden />
          </Button>
        </Can>
      </div>
    </header>
  );
}
