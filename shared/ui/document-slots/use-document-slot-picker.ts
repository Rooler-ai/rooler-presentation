"use client";

import { useCallback, useRef, useState } from "react";

/**
 * Which slot's modal is open, for a slot grid or checklist. The slot stays
 * picked after its modal closes, so the modal fades out with its content;
 * closing hands focus back to the tile / row that opened it (`refFor`).
 */
export function useDocumentSlotPicker<K extends string | number>() {
  const [picked, setPicked] = useState<{ key: K; open: boolean } | null>(null);
  const triggers = useRef(new Map<K, HTMLButtonElement>());

  const open = useCallback((key: K) => setPicked({ key, open: true }), []);

  const close = useCallback(() => {
    if (!picked) return;
    const key = picked.key;
    setPicked({ key, open: false });
    setTimeout(() => triggers.current.get(key)?.focus(), 0);
  }, [picked]);

  const refFor = useCallback(
    (key: K) => (node: HTMLButtonElement | null) => {
      if (node) triggers.current.set(key, node);
      else triggers.current.delete(key);
    },
    [],
  );

  return {
    /** The slot on screen (kept while its modal fades out), or null. */
    pickedKey: picked?.key ?? null,
    isOpen: picked?.open ?? false,
    open,
    close,
    /** `onOpenChange` for the modal: closing returns focus. */
    onOpenChange: (next: boolean) => {
      if (!next) close();
    },
    refFor,
  };
}

export type DocumentSlotPicker<K extends string | number> = ReturnType<
  typeof useDocumentSlotPicker<K>
>;
