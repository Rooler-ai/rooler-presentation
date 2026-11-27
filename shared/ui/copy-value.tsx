"use client";

import { copyToClipboardWithToast } from "./copy-to-clipboard";
import { IconCopy06 } from "@/shared/ui/icons";

/**
 * Detail-row value with a trailing copy button (the Load Information canon,
 * Figma 219:10354): plain sm/medium text, the icon appears only for a real
 * value ("—" renders bare). Used by the load and claim info panels.
 */
export function CopyValue({ value, copyTitle }: { value: string; copyTitle: string }) {
  return (
    <span className="flex items-center gap-3">
      <span className="text-sm font-medium text-label">{value}</span>
      {value !== "—" ? (
        <button
          type="button"
          aria-label={`Copy ${copyTitle}`}
          onClick={() => void copyToClipboardWithToast(value, copyTitle)}
          className="text-label-secondary hover:text-label"
        >
          <IconCopy06 className="h-4 w-4" />
        </button>
      ) : null}
    </span>
  );
}
