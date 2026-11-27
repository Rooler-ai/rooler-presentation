"use client";

import { create } from "zustand";

import type { ImportKind } from "@/shared/api/generated/models";

interface ImportStore {
  /** Table being imported into; null = dialog closed. */
  kind: ImportKind | null;
  /**
   * Query-key roots the opener wants invalidated after a successful commit
   * (e.g. `[["trucks"]]`). The imports feature can't import other features'
   * key factories (FSD), so the page supplies them.
   */
  invalidateKeys: readonly (readonly unknown[])[];
  isDialogOpen: boolean;

  openImport: (kind: ImportKind, invalidateKeys?: readonly (readonly unknown[])[]) => void;
  closeImport: () => void;
}

export const useImportStore = create<ImportStore>((set) => ({
  kind: null,
  invalidateKeys: [],
  isDialogOpen: false,

  openImport: (kind, invalidateKeys = []) => set({ kind, invalidateKeys, isDialogOpen: true }),

  closeImport: () => set({ kind: null, invalidateKeys: [], isDialogOpen: false }),
}));
