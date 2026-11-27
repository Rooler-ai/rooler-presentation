"use client";

import type { ImportKind } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { Can } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { ButtonsGroupItem } from "@/shared/ui/buttons-group";
import { IconUpload01 } from "@/shared/ui/icons";

import { IMPORT_KIND_PERMISSION } from "../lib/import-kind-permission";
import { useImportStore } from "../model/use-import-store";

export { IMPORT_KIND_PERMISSION };

export interface ImportButtonProps {
  /** Target table — must be a kind the backend's import pipeline supports. */
  kind: ImportKind;
  /** Query-key roots to invalidate after a successful import (e.g. `[["trucks"]]`). */
  invalidateKeys?: readonly (readonly unknown[])[];
  title?: string;
  /** Defaults to the design-refresh `bar` toolbar square (36px) to sit beside the export icon. */
  className?: string;
  /** Render as a `ButtonsGroupItem` cell — for toolbars that fold import /
   *  export / filter into one segmented group (Figma 3853:77250). */
  grouped?: boolean;
}

/**
 * Icon button opening the import wizard for one table. Renders nothing when
 * the user may not create rows of that kind (`IMPORT_KIND_PERMISSION`). Mirrors
 * `TableExportIconButton` — the pair sits together at the toolbar end
 * (pass via `renderToolbarEnd`, which renders right before Export).
 */
export function ImportButton({
  kind,
  invalidateKeys,
  title = "Import from file",
  className,
  grouped = false,
}: ImportButtonProps) {
  const openImport = useImportStore((state) => state.openImport);

  if (grouped) {
    return (
      <Can permission={IMPORT_KIND_PERMISSION[kind]}>
        <ButtonsGroupItem
          className={className}
          onClick={() => openImport(kind, invalidateKeys)}
          title={title}
          aria-label={title}
        >
          <IconUpload01 aria-hidden />
        </ButtonsGroupItem>
      </Can>
    );
  }

  return (
    <Can permission={IMPORT_KIND_PERMISSION[kind]}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={cn("size-9 shrink-0 rounded-[10px] p-0 shadow-none", className)}
        onClick={() => openImport(kind, invalidateKeys)}
        title={title}
        aria-label={title}
      >
        <IconUpload01 className="h-4 w-4" />
      </Button>
    </Can>
  );
}
