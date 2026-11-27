"use client";

import { useEffect, useState } from "react";
import { Copy } from "lucide-react";

import { copyToClipboardWithToast } from "@/shared/ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Spinner } from "@/shared/ui/components/spinner";
import { getApiErrorMessage } from "@/shared/lib";

import { prettifyMessageMeta } from "../../lib/prettify-message-meta";
import { useDispatchPreviewQuery } from "../../hooks";
import { DispatchMessagePreview } from "./dispatch-message-preview";

interface DispatchPreviewDialogProps {
  tripUuid: string | null;
  loadNumber: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * What the driver would receive on dispatch, rendered from the user's dispatch
 * template without sending anything (`GET /trips/{uuid}/dispatch/preview`).
 *
 * There is no Send here — dispatching is a status action with its own confirm —
 * so the message box is editable and its edits live only in this dialog: they
 * change what Copy puts on the clipboard, nothing else. `POST /trips/{uuid}/
 * dispatch` accepts no message body, so a real send always renders from the
 * template regardless of what was typed here.
 *
 * The box is a textarea, so a markup template shows its tags here rather than
 * the rendered mail the send dialog draws — that is the cost of being able to
 * edit it, and this dialog exists to be copied from.
 */
export function DispatchPreviewDialog({
  tripUuid,
  loadNumber,
  open,
  onOpenChange,
}: DispatchPreviewDialogProps) {
  const { data, isLoading, isError, error } = useDispatchPreviewQuery(tripUuid, open);

  /* The edited text. Re-seeded whenever a fresh render arrives (a different
     trip, a refetch) so the box never shows edits made against a message that
     is no longer the one on screen. */
  const rendered = data?.rendered_message ?? "";
  const [draft, setDraft] = useState("");
  useEffect(() => {
    setDraft(prettifyMessageMeta(rendered));
  }, [rendered]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Wider than the send dialog on purpose: this one exists to be read and
          copied from, and a rendered message carries long stop addresses and a
          route-map URL that wrap badly in a narrow column. */}
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Dispatch preview</DialogTitle>
          <DialogDescription>
            {data?.name
              ? `Rendered from "${data.name}" — nothing is sent.`
              : `What the driver would receive for ${loadNumber?.trim() ? `load ${loadNumber}` : "this load"}. Nothing is sent.`}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-10">
            <Spinner className="size-5" />
          </div>
        ) : isError ? (
          <p className="py-6 text-sm text-destructive">
            {getApiErrorMessage(error, "Could not render the dispatch preview.")}
          </p>
        ) : data ? (
          <>
            <DispatchMessagePreview
              message={data.rendered_message}
              value={draft}
              onValueChange={setDraft}
              className="min-h-[50vh] max-h-[70vh]"
            />
            <div className="flex justify-end">
              <button
                type="button"
                /* Copies what is on screen, edits included — the point of an
                   editable box here is to tidy a message before pasting it. */
                onClick={() => void copyToClipboardWithToast(draft, "Dispatch message")}
                className="flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-sm font-medium text-label hover:bg-surface-secondary"
              >
                <Copy className="size-4" />
                Copy message
              </button>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
