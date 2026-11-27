"use client";

import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";

/** Cancel + submit band of the card's modals (the `FormModal` footer canon). */
export function MatchDialogFooter({
  formId,
  submitLabel,
  isPending,
  destructive = false,
  onCancel,
}: {
  formId: string;
  submitLabel: string;
  isPending: boolean;
  destructive?: boolean;
  onCancel: () => void;
}) {
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-9 min-w-20 rounded-xl border-line shadow-none"
        disabled={isPending}
        onClick={onCancel}
      >
        Cancel
      </Button>
      <Button
        type="submit"
        form={formId}
        variant={destructive ? "destructive" : "default"}
        className="h-9 min-w-20 gap-1.5 rounded-xl px-4 shadow-none"
        disabled={isPending}
      >
        {isPending ? <Spinner className="size-4" /> : null}
        {submitLabel}
      </Button>
    </>
  );
}
