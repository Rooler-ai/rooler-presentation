"use client";

import { Spinner } from "@/shared/ui/components/spinner";
import { IconEdit02 } from "@/shared/ui/icons";

import { useArLoadInvoiceEdit } from "../lib/ar-load-invoice-edit-context";

/** Same shell as the page header's own buttons — this one stands in their row. */
const headerButtonClassName =
  "flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-sm font-medium text-label hover:bg-surface-secondary disabled:opacity-50";

/**
 * Edit / Cancel / Save for the load page's Invoice tab, rendered in the header
 * where "Edit load" sits on the other tabs.
 *
 * On the Invoice tab, load edit mode is the wrong target: it has no Invoice
 * step, so entering it silently switched the user back to the trip. This edits
 * the invoice instead, in place — the tab's cards turn into fields.
 */
export function ArLoadInvoiceEditAction() {
  const edit = useArLoadInvoiceEdit();
  if (!edit?.canEdit) return null;

  if (edit.isEditing) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={edit.cancelEditing}
          disabled={edit.isSaving}
          className={headerButtonClassName}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={edit.save}
          disabled={edit.isSaving}
          className="flex h-9 items-center gap-1.5 rounded-[10px] bg-primary px-3 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
        >
          {edit.isSaving ? <Spinner className="h-4 w-4" /> : null}
          Save
        </button>
      </div>
    );
  }

  return (
    <button type="button" onClick={edit.startEditing} className={headerButtonClassName}>
      <IconEdit02 className="h-4 w-4" />
      Edit invoice
    </button>
  );
}
