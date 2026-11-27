"use client";

import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";

/** Cancel + the submit button bound to the dialog's `<form id>` (FormModal footer). */
export function AssignmentDialogFooter({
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
        className="h-9 rounded-[10px]"
        onClick={onCancel}
        disabled={isPending}
      >
        Cancel
      </Button>
      <Button
        type="submit"
        form={formId}
        variant={destructive ? "destructive" : "default"}
        className="h-9 rounded-[10px]"
        disabled={isPending}
      >
        {isPending ? <Spinner className="size-4" aria-hidden /> : null}
        {submitLabel}
      </Button>
    </>
  );
}
