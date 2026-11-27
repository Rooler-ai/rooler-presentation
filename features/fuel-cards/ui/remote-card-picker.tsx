"use client";

import { useCallback, useId, type UIEvent } from "react";

import type { RemoteCardRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Skeleton } from "@/shared/ui/components/skeleton";

/** Fetch the next page once the box is scrolled within this many px of the bottom. */
const SCROLL_FETCH_THRESHOLD_PX = 80;

export interface RemoteCardPickerProps {
  rows: RemoteCardRead[];
  isLoading: boolean;
  /** The picked row's `card_number` — rows carry no uuid until imported. */
  pickedCardNumber: string | null;
  onPick: (row: RemoteCardRead) => void;
  emptyLabel?: string;
  /** Roster is paginated on the backend — scrolling the box near its bottom fetches more. */
  hasNextPage?: boolean;
  fetchNextPage?: () => void;
  isFetchingNextPage?: boolean;
}

/**
 * One card gets linked, so this is a radio pick wearing the design's checkbox
 * shape (same pattern as the driver wizard's "attach an existing card" tab).
 * A row already on file (`already_imported`) is shown but locked — it exists
 * here for context (so it doesn't look missing from the roster) but can't be
 * picked again.
 */
export function RemoteCardPicker({
  rows,
  isLoading,
  pickedCardNumber,
  onPick,
  emptyLabel = "Nothing on this network yet.",
  hasNextPage,
  fetchNextPage,
  isFetchingNextPage,
}: RemoteCardPickerProps) {
  const groupName = useId();

  const handleScroll = useCallback(
    (event: UIEvent<HTMLDivElement>) => {
      if (!fetchNextPage || !hasNextPage || isFetchingNextPage) return;
      const el = event.currentTarget;
      if (el.scrollHeight - el.scrollTop - el.clientHeight < SCROLL_FETCH_THRESHOLD_PX) {
        fetchNextPage();
      }
    },
    [fetchNextPage, hasNextPage, isFetchingNextPage],
  );

  return (
    <div
      role="radiogroup"
      aria-label="Card to link"
      className="flex flex-col overflow-hidden rounded-xl border border-line"
    >
      <div className="grid shrink-0 grid-cols-[44px_1fr_1.2fr_1fr] border-b border-line bg-surface-secondary text-sm font-semibold text-label-tertiary">
        <span aria-hidden />
        <span className="px-3 py-3">Card number</span>
        <span className="px-3 py-3">On the network as</span>
        <span className="px-3 py-3">Matched driver</span>
      </div>

      {/* Capped and scrolled on its own — a big roster shouldn't push the
          rest of the form (or the whole dialog) off screen with it. Sized to
          roughly absorb the space the card visual gives up in link mode
          (cards-list dialog), so switching tabs doesn't just shrink the
          dialog and waste that height — it hands it to the table instead. */}
      <div className="max-h-96 overflow-y-auto" onScroll={handleScroll}>
        {isLoading ? (
          <div className="flex flex-col gap-1 p-3">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : rows.length === 0 ? (
          <div className="flex min-h-[100px] items-center justify-center p-6 text-sm text-label-secondary">
            {emptyLabel}
          </div>
        ) : (
          rows.map((row) => {
            const isPicked = row.card_number === pickedCardNumber;
            const isLocked = Boolean(row.already_imported);
            return (
              <label
                key={row.card_number}
                className={cn(
                  "grid min-h-[44px] grid-cols-[44px_1fr_1.2fr_1fr] items-center border-b border-line text-left text-sm text-label last:border-b-0",
                  isLocked
                    ? "cursor-not-allowed opacity-50"
                    : cn(
                        "cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-inset",
                        isPicked ? "bg-surface-secondary" : "hover:bg-surface-secondary",
                      ),
                )}
              >
                <span className="flex items-center justify-center">
                  <input
                    type="radio"
                    name={groupName}
                    value={row.card_number}
                    checked={isPicked}
                    disabled={isLocked}
                    onChange={() => onPick(row)}
                    className="sr-only"
                  />
                  <Checkbox
                    checked={isPicked}
                    disabled={isLocked}
                    tabIndex={-1}
                    aria-hidden
                    className="pointer-events-none"
                  />
                </span>
                <span className="truncate px-3 font-medium">{row.card_number}</span>
                <span className="truncate px-3 text-label-secondary">
                  {row.name || row.email || row.phone || "—"}
                </span>
                <span className="truncate px-3">
                  {isLocked ? (
                    <span className="text-label-tertiary">Already linked</span>
                  ) : row.matched_driver ? (
                    row.matched_driver.name || "Matched"
                  ) : (
                    <span className="text-label-tertiary">No match</span>
                  )}
                </span>
              </label>
            );
          })
        )}
        {isFetchingNextPage ? (
          <div className="flex items-center justify-center gap-1 border-t border-line py-2 text-sm text-label-tertiary">
            <Skeleton className="h-4 w-24" />
          </div>
        ) : null}
      </div>
    </div>
  );
}
