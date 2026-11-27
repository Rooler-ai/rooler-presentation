"use client";

import type { ReactNode } from "react";

import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconArrowNarrowLeft, IconDotsVertical } from "@/shared/ui/icons";
import { DetailEditActions, ScopedLink, copyToClipboardWithToast } from "@/shared/ui";

export type IssueDetailPageHeaderProps = {
  /** The bar's label — the SECTION name ("Issues", Figma 3260:71773); the task's title leads the rail. */
  name: string;
  backHref: string;
  issueUuid: string;
  /**
   * Optional badge beside the name. The issue page no longer passes one (Figma
   * 3260:71772 has none; the rail leads with the lifecycle status) — kept for
   * other callers.
   */
  statusSlot?: ReactNode;
  /**
   * Extra DropdownMenuItems (Archive / Unarchive / Delete). Any dialog they
   * open MUST be mounted by the caller, not here: DropdownMenuContent unmounts
   * its children on close and would take the AlertDialog with it.
   */
  menuSlot?: ReactNode;
  /** Edit mode swaps the action cluster for Cancel / Save — the driver canon. */
  isEditing?: boolean;
  /** Absent until the issue has loaded — the whole page is editable. */
  onStartEdit?: () => void;
  onCancelEdit?: () => void;
  onSaveEdit?: () => void;
  isSaving?: boolean;
};

/**
 * Fleet task detail page header — the 54px bar of the truck / driver detail
 * canon (Figma 3260:71772: `bg-surface px-4 py-[11px]`, one 20/32 medium
 * label, no bottom rule — the 4px band under it is the column wrapper's
 * `pt-1`): back arrow and section name on the left, Edit and overflow actions on
 * the right, swapping to Cancel / Save while editing. There is no tab strip
 * under it: the task is one screen.
 *
 * Edit owns the whole page: the read faces carry no controls of their own, so
 * there is exactly one way to change a task and one place to commit it.
 */
export function IssueDetailPageHeader({
  name,
  backHref,
  issueUuid,
  statusSlot,
  menuSlot,
  isEditing = false,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  isSaving = false,
}: IssueDetailPageHeaderProps) {
  return (
    <header className="flex h-[54px] shrink-0 items-center justify-between gap-4 bg-surface px-4 py-[11px]">
      <div className="flex min-w-0 items-center gap-3">
        <ScopedLink href={backHref} className="flex min-w-0 items-center gap-2">
          <IconArrowNarrowLeft className="size-6 shrink-0 text-label" aria-hidden="true" />
          <span className="truncate text-xl/8 font-medium text-label">{name}</span>
        </ScopedLink>
        {statusSlot ? <div className="shrink-0">{statusSlot}</div> : null}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <DetailEditActions
          isEditing={isEditing}
          onStartEdit={onStartEdit}
          onCancel={() => onCancelEdit?.()}
          onSave={() => onSaveEdit?.()}
          isSaving={isSaving}
          editLabel="Edit task"
        />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="size-9 p-0" aria-label="More task actions">
              <IconDotsVertical className="size-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {/* `copyToClipboardWithToast` takes the NAME of the thing — it
                renders the "<name> copied" toast itself. */}
            <DropdownMenuItem onSelect={() => void copyToClipboardWithToast(issueUuid, "Task ID")}>
              Copy task ID
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => void copyToClipboardWithToast(window.location.href, "Link")}
            >
              Copy link
            </DropdownMenuItem>
            {menuSlot ? (
              <>
                <DropdownMenuSeparator />
                {menuSlot}
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
