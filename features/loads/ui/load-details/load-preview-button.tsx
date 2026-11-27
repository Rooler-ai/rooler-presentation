"use client";

import { useState } from "react";

import { IconEye } from "@/shared/ui/icons";

import type { Load } from "../../model/types";
import { DispatchPreviewDialog } from "./dispatch-preview-dialog";

/**
 * Header "Preview" (Figma 3800:74095) — what the driver would receive on
 * dispatch, rendered from the template without sending anything. It used to
 * sit in the ⋮ menu as "Preview dispatch message"; the design gives it its own
 * button, so the menu item is gone and this is the single way in.
 *
 * A pure read, so no permission gate and no lock check — it is also how you
 * confirm the template still resolves on a load that is already invoiced.
 * Hidden without a trip: there is nothing to render a dispatch message from.
 */
export function LoadPreviewButton({ load }: { load: Load }) {
  const [open, setOpen] = useState(false);

  if (!load.trip) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-sm font-medium text-label hover:bg-surface-secondary"
      >
        <IconEye className="h-4 w-4" />
        Preview
      </button>

      <DispatchPreviewDialog
        tripUuid={load.trip.uuid}
        loadNumber={load.load_number}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
