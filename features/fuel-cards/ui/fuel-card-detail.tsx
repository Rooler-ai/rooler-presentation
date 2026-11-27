"use client";
import { getApiErrorMessage } from "@/shared/lib/errors";

import { useState, type ReactNode } from "react";

import type { FuelCardRead } from "@/shared/api/generated/models";
import { ConfirmDialog } from "@/shared/ui";
import { showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { useDeleteFuelCardMutation } from "../hooks/use-fuel-card-mutations";
import { AssignFuelCardDialog, UnassignFuelCardDialog } from "./assign-fuel-card-dialog";
import { FuelCardDetailToolbar } from "./fuel-card-detail-toolbar";
import { FuelCardFormDialog } from "./fuel-card-form-dialog";
import { FuelCardSidePanel } from "./fuel-card-side-panel";

const holderName = (card: FuelCardRead): string | null => {
  if (card.assigned_to === "driver") return card.current_driver?.full_name ?? "Driver";
  if (card.assigned_to === "truck") return `Truck ${card.current_truck?.truck_number ?? "—"}`;
  return null;
};

export interface FuelCardDetailProps {
  card: FuelCardRead;
  /** Back to the cards list — the caller owns routing. */
  onBack: () => void;
  /** Where to go once the card is gone (defaults to `onBack`). */
  onDeleted?: () => void;
  /** The card's purchases (`CardFuelTransactions`) — injected from the app layer. */
  transactionsSlot: ReactNode;
  /** `FilesSection` slot — injected from the app layer (FSD: feature→feature ban). */
  filesSlot?: ReactNode;
}

/**
 * Fuel card detail page (Figma 1113:71510): purchases on the left, the card
 * itself with holder history / notes / files on the right, and the whole
 * lifecycle (status, reassign, take back, edit, delete) in the header.
 */
export function FuelCardDetail({
  card,
  onBack,
  onDeleted,
  transactionsSlot,
  filesSlot,
}: FuelCardDetailProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [unassignOpen, setUnassignOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const deleteMutation = useDeleteFuelCardMutation();

  const handleDelete = () => {
    deleteMutation.mutate(card.uuid, {
      onSuccess: () => {
        showSuccessToast("Fuel card deleted");
        setDeleteOpen(false);
        (onDeleted ?? onBack)();
      },
      onError: (error) =>
        showErrorToast(getApiErrorMessage(error, "Failed to delete the fuel card")),
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <FuelCardDetailToolbar
        card={card}
        onBack={onBack}
        onReassign={() => setAssignOpen(true)}
        onTakeBack={() => setUnassignOpen(true)}
        onEdit={() => setEditOpen(true)}
        onDelete={() => setDeleteOpen(true)}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden xl:flex-row">
        <section className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4">
          <h2 className="shrink-0 text-lg leading-6 font-semibold text-label">Transactions</h2>
          {transactionsSlot}
        </section>

        <aside className="flex min-h-0 shrink-0 flex-col overflow-y-auto border-line xl:w-[401px] xl:border-l">
          <FuelCardSidePanel card={card} filesSlot={filesSlot} />
        </aside>
      </div>

      <FuelCardFormDialog open={editOpen} onOpenChange={setEditOpen} card={card} />
      <AssignFuelCardDialog cardUuid={card.uuid} open={assignOpen} onOpenChange={setAssignOpen} />
      <UnassignFuelCardDialog
        cardUuid={card.uuid}
        holderName={holderName(card)}
        open={unassignOpen}
        onOpenChange={setUnassignOpen}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        contentClassName="sm:max-w-sm"
        title="Delete this fuel card?"
        description={
          <>
            {card.nickname?.trim()
              ? `“${card.nickname}” `
              : `Card •••• ${card.last4 ?? card.card_number.slice(-4)} `}
            and its holder history will be removed. This cannot be undone.
          </>
        }
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        variant="default"
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
