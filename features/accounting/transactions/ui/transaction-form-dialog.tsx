"use client";

import { Dialog, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";

import { TransactionForm } from "./transaction-form";

export interface TransactionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Modal host for the `TransactionForm`. Radix unmounts the content on close, so
 * the form remounts with fresh defaults each open; the form's create mutation
 * invalidates the list cache so the table refreshes without a page reload.
 */
export function TransactionFormDialog({ open, onOpenChange }: TransactionFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-0 bg-transparent p-0 shadow-none sm:max-w-2xl">
        <DialogTitle className="sr-only">Create transaction</DialogTitle>
        <TransactionForm onSuccess={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
