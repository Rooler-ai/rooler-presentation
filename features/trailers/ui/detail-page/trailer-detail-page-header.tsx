"use client";

import type { ReactNode } from "react";

import { ScopedLink, copyToClipboardWithToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconArrowNarrowLeft, IconDotsVertical, IconEdit02 } from "@/shared/ui/icons";

export type TrailerDetailPageHeaderProps = {
  /** Trailer number — the page title next to the back arrow. */
  name: string;
  /** Where the back arrow goes (the trailers table). */
  backHref: string;
  trailerUuid: string;
  /** Edit mode swaps the action cluster for Cancel / Save, as on the truck page. */
  isEditing?: boolean;
  /** Absent until the trailer record has loaded — the button hides meanwhile. */
  onStartEdit?: () => void;
  onCancelEdit?: () => void;
  onSaveEdit?: () => void;
  isSaving?: boolean;
  /**
   * Extra items appended to the ⋮ menu (the company Assign / Transfer /
   * Unassign actions). Composed in the widget layer, so the route passes them in.
   */
  menuSlot?: ReactNode;
};

/**
 * Trailer detail page header (Figma 2044:164505): a 54px bar with the back
 * arrow and trailer number on the left, and the Edit / overflow actions on the
 * right. Figma labels the button "Edit driver" — cloned from the truck frame.
 */
export function TrailerDetailPageHeader({
  name,
  backHref,
  trailerUuid,
  isEditing = false,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  isSaving = false,
  menuSlot,
}: TrailerDetailPageHeaderProps) {
  return (
    <header className="flex h-[54px] shrink-0 items-center justify-between gap-4 bg-surface px-4 py-3">
      <ScopedLink href={backHref} className="flex min-w-0 items-center gap-2">
        <IconArrowNarrowLeft className="size-6 shrink-0 text-label" aria-hidden="true" />
        <span className="truncate text-xl/8 font-medium text-label">{name}</span>
      </ScopedLink>

      <div className="flex shrink-0 items-center gap-2">
        {isEditing ? (
          <>
            <Button
              variant="outline"
              className="h-9 px-4"
              onClick={onCancelEdit}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button className="h-9 px-4" onClick={onSaveEdit} disabled={isSaving}>
              {isSaving ? <Spinner className="size-4" /> : null}
              Save
            </Button>
          </>
        ) : onStartEdit ? (
          <Button variant="outline" className="h-9 px-3" onClick={onStartEdit}>
            <IconEdit02 className="size-4" aria-hidden="true" />
            Edit trailer
          </Button>
        ) : null}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="size-9 p-0" aria-label="More trailer actions">
              <IconDotsVertical className="size-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onSelect={() => void copyToClipboardWithToast(trailerUuid, "Trailer ID")}
            >
              Copy trailer ID
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => void copyToClipboardWithToast(window.location.href, "Link")}
            >
              Copy link
            </DropdownMenuItem>
            {menuSlot}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
