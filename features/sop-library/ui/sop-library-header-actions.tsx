"use client";

import { useState } from "react";

import { ReportingBoundary } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconPlus } from "@/shared/ui/icons";

import { NewSopDialog } from "./new-sop-dialog";

/**
 * "New SOP", right of the library's title. Offered to every reader: whether
 * they may start one for a department is the backend's answer (its manager,
 * delegate, members where allowed, `sop:publish`), said in the dialog.
 */
export function SopLibraryHeaderActions() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        className="h-9 gap-1.5 rounded-xl px-3 shadow-none"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <IconPlus className="size-4" aria-hidden />
        New SOP
      </Button>
      {open ? (
        <ReportingBoundary name="sop-library-new-sop">
          <NewSopDialog open={open} onOpenChange={setOpen} />
        </ReportingBoundary>
      ) : null}
    </>
  );
}
