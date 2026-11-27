"use client";

import type { Ref } from "react";

import { DocumentFolderIcon } from "../document-folder-icon";

export interface DocumentSlotTileProps {
  title: string;
  /** The second line — "Signed Oct 02, 2026", "Expires May 14, 2029", "Not uploaded". */
  subline: string;
  /** A file is on the slot: the folder glyph turns primary. */
  onFile: boolean;
  /** Opens the slot's modal. */
  onOpen: () => void;
  /** The tile takes focus back when its modal closes. */
  ref?: Ref<HTMLButtonElement>;
}

/**
 * One document slot of a slot grid (Figma 5538:79413): on the card surface
 * with a border and a 16px radius, px 16 / py 12, 8px apart — the folder glyph
 * (primary once a file is on file, grey while the slot is missing), the
 * slot's title (14/20 semibold) and its second line (14/20 tertiary). No
 * status pill — the designer took "Missing" off the frame. The whole tile is
 * the button that opens the slot's modal.
 */
export const DocumentSlotTile = ({
  title,
  subline,
  onFile,
  onOpen,
  ref,
}: DocumentSlotTileProps) => (
  <button
    ref={ref}
    type="button"
    onClick={onOpen}
    aria-haspopup="dialog"
    className="flex h-full w-full min-w-0 cursor-pointer flex-col items-start gap-2 rounded-2xl border border-line bg-surface-card px-4 py-3 text-left outline-none transition-colors hover:border-label-quaternary focus-visible:ring-2 focus-visible:ring-primary"
  >
    <DocumentFolderIcon hasFiles={onFile} className="h-6 w-7.25 shrink-0" />
    <span className="flex min-w-0 flex-col text-sm/5">
      <span className="font-semibold text-label">{title}</span>
      <span className="font-medium text-label-tertiary">
        {subline}
        {onFile ? null : <span className="sr-only"> (missing)</span>}
      </span>
    </span>
  </button>
);
