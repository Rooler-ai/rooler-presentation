"use client";

import { IconArrowNarrowLeft } from "@/shared/ui/icons";

/** The review step's way back to the files — the read is dropped, the step keeps its picks. */
export function BackToUpload({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1 text-sm/5 font-medium text-label-secondary transition-colors hover:text-label"
    >
      <IconArrowNarrowLeft className="size-4" aria-hidden />
      {label}
    </button>
  );
}
