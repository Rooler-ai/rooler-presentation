"use client";

import { useState } from "react";
import dynamic from "next/dynamic";

import { useImportStore } from "../model/use-import-store";

const ImportDialogInner = dynamic(() => import("./import-dialog").then((mod) => mod.ImportDialog), {
  ssr: false,
  loading: () => null,
});

/**
 * Lazy gate for the globally-mounted import wizard — keeps the heavy dialog
 * (spreadsheet preview, wizard steps) out of every page's eager bundle. The
 * chunk downloads on the first `openImport()`; the dialog then stays mounted
 * so open/close semantics, the close animation and internal state behave
 * exactly as an always-mounted dialog. Renders nothing until first open, so
 * no layout shift.
 */
export function ImportDialog() {
  const isDialogOpen = useImportStore((state) => state.isDialogOpen);
  const [hasOpened, setHasOpened] = useState(false);
  if (isDialogOpen && !hasOpened) setHasOpened(true);

  if (!hasOpened) return null;
  return <ImportDialogInner />;
}
