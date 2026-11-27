"use client";

import { useEffect, useRef, useState } from "react";

import { getApiErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useSetDriverMetaNoteMutation } from "../../hooks";
import { readDriverMetaNote, type DriverMetaNoteKey } from "../../model/driver-meta";
import type { Dispatch } from "../../model/dispatch";

/**
 * A no-load row's inline note, typed straight in the cell: with no load there
 * is nothing for the board to derive, so the dispatcher's own text is the
 * value. Persisted into the primary driver's `meta` under `metaKey` and
 * mirrored to the co-driver's; the input keeps its own value while the PATCH
 * round-trips, so typing never snaps back.
 *
 * Shared by Origin/Delivery and Appointment — the two cells differ only in the
 * meta key and their wording.
 */
export function DriverMetaNoteCell({
  dispatch,
  metaKey,
  placeholder,
  ariaLabel,
  errorMessage = "Failed to save the note",
}: {
  dispatch: Dispatch;
  metaKey: DriverMetaNoteKey;
  placeholder: string;
  ariaLabel: string;
  errorMessage?: string;
}) {
  const { primaryDriverId, primaryDriverMeta, coDriverId, coDriverMeta } = dispatch;
  const serverNote = readDriverMetaNote(primaryDriverMeta, metaKey);
  const [note, setNote] = useState(serverNote);
  // Escape blurs synchronously, before the reset re-renders — the flag is what
  // stops the blur commit from saving the value the user just discarded.
  const cancelledRef = useRef(false);
  const canEdit = useCan(PERMISSIONS.DRIVER_UPDATE) && Boolean(primaryDriverId);
  const { mutateAsync, isPending } = useSetDriverMetaNoteMutation(metaKey);

  useEffect(() => {
    setNote(serverNote);
  }, [serverNote]);

  if (!canEdit) {
    return <span className="truncate text-sm">{serverNote}</span>;
  }

  const commit = async () => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      return;
    }
    const trimmed = note.trim();
    if (trimmed === serverNote.trim()) {
      setNote(serverNote);
      return;
    }
    try {
      await mutateAsync({
        note: trimmed,
        primary: { uuid: primaryDriverId, meta: primaryDriverMeta },
        coDriver: coDriverId ? { uuid: coDriverId, meta: coDriverMeta } : null,
      });
    } catch (error) {
      setNote(serverNote);
      showErrorToast(getApiErrorMessage(error, errorMessage));
    }
  };

  return (
    <input
      type="text"
      value={note}
      placeholder={placeholder}
      aria-label={ariaLabel}
      disabled={isPending}
      onChange={(event) => setNote(event.target.value)}
      onBlur={() => void commit()}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          cancelledRef.current = true;
          setNote(serverNote);
          event.currentTarget.blur();
        }
      }}
      className="h-8 w-full truncate rounded-none border-none bg-transparent px-1 text-sm outline-none placeholder:text-label-quaternary focus:bg-accent/50 disabled:opacity-60"
    />
  );
}
