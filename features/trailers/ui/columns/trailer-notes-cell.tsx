"use client";

import { NotesActivityDialog } from "@/shared/ui";
import { IconMessageTextSquare } from "@/shared/ui/icons";

/**
 * The trailer's note count, opening the shared Notes & Activity modal on the
 * same owner the detail page's sidebar uses (`owner_type=trailers`). A trailer
 * with no notes still opens it — that is how a note gets written from the list.
 */
export function TrailerNotesCell({ trailerId, count }: { trailerId: string; count: number }) {
  return (
    <NotesActivityDialog
      ownerUuid={trailerId}
      ownerType="trailers"
      trigger={
        <button
          type="button"
          onClick={(event) => event.stopPropagation()}
          className="inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-[14px] px-2 text-sm text-label-secondary hover:bg-surface-secondary"
          aria-label={count === 1 ? "1 note" : `${count} notes`}
        >
          <IconMessageTextSquare className="size-4 shrink-0" aria-hidden="true" />
          {count}
        </button>
      }
    />
  );
}
