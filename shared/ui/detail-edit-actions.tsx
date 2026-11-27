"use client";

import { Button } from "./components/button";
import { Spinner } from "./components/spinner";
import { IconEdit02 } from "./icons";

export interface DetailEditActionsProps {
  isEditing: boolean;
  /** Absent → no Edit button: the record is not loaded, or the viewer may not update it. */
  onStartEdit?: () => void;
  onCancel: () => void;
  onSave: () => void;
  isSaving?: boolean;
  /** Read-mode button text — "Edit task", "Edit maintenance". */
  editLabel?: string;
}

/**
 * The action cluster of a detail page with ONE page-wide draft: `Edit` while
 * reading, `Cancel` / `Save` while editing — the truck / driver / fleet-task
 * canon. Goes into a page header's action slot, left of the overflow menu.
 */
export function DetailEditActions({
  isEditing,
  onStartEdit,
  onCancel,
  onSave,
  isSaving = false,
  editLabel = "Edit",
}: DetailEditActionsProps) {
  if (isEditing) {
    return (
      <>
        <Button variant="outline" className="h-9 px-4" onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
        <Button className="h-9 px-4" onClick={onSave} disabled={isSaving}>
          {isSaving ? <Spinner className="size-4" /> : null}
          Save
        </Button>
      </>
    );
  }
  if (!onStartEdit) return null;
  return (
    <Button variant="outline" className="h-9 px-3" onClick={onStartEdit}>
      <IconEdit02 className="size-4" aria-hidden="true" />
      {editLabel}
    </Button>
  );
}
