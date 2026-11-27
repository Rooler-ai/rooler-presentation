"use client";

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { useUser } from "@/entities/user";
import { useScopeKey } from "@/shared/tenancy";
import { reportError } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";

import { appChatApi } from "../api/requests";
import { applyNewMessage } from "../realtime/apply-chat-event";
import {
  useAttachmentOutbox,
  type AttachmentDraft,
  type PendingUpload,
} from "../model/attachment-outbox";

/** A photo on a bad connection does not fit the client's default timeout. */
const UPLOAD_TIMEOUT_MS = 120_000;

/**
 * Auto-send races a manual retry of the same upload, and both would POST the
 * file twice. Module-level so the guard survives re-renders.
 */
const inFlight = new Set<string>();

/**
 * Sends staged files, one multipart POST per file, and keeps the pending
 * bubbles in sync. The created message goes through the *same* upsert the
 * realtime handler uses: the sender receives their own `new_message` over the
 * socket as well, and uuid-dedupe makes the order irrelevant.
 */
export function useAttachmentUpload() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const user = useUser();
  const currentUserUuid = user?.uuid ?? null;

  const enqueue = useAttachmentOutbox((state) => state.enqueue);
  const setStatus = useAttachmentOutbox((state) => state.setStatus);
  const setProgress = useAttachmentOutbox((state) => state.setProgress);
  const remove = useAttachmentOutbox((state) => state.remove);

  const send = useCallback(
    async (upload: PendingUpload) => {
      if (inFlight.has(upload.id)) return;
      inFlight.add(upload.id);
      setStatus(upload.id, "uploading");
      setProgress(upload.id, 0);

      try {
        // `content` is optional when a file is attached (it defaults to "" in
        // the API schema) — no placeholder character needed.
        const message = await appChatApi.sendMessage(
          upload.channelUuid,
          { content: upload.caption.trim() || undefined, file: upload.draft.file },
          {
            timeout: UPLOAD_TIMEOUT_MS,
            onUploadProgress: (event) => {
              if (event.total) setProgress(upload.id, event.loaded / event.total);
            },
          },
        );

        applyNewMessage(
          queryClient,
          scopeKey,
          { type: "new_message", channel_uuid: upload.channelUuid, message },
          currentUserUuid,
        );
        remove(upload.id);
      } catch (error) {
        // No-op for the HTTP failure (interceptor); the only report for a local
        // throw (cache upsert). Kept in the list as a "Not delivered · click to
        // retry" bubble (F042).
        reportError(error, {
          tags: { flow: "app_chat_attachment_upload" },
          extra: {
            channelUuid: upload.channelUuid,
            size: upload.draft.size,
            type: upload.draft.type,
          },
        });
        setStatus(upload.id, "failed");
        showApiErrorToast(error, "Could not send the attachment.");
      } finally {
        inFlight.delete(upload.id);
      }
    },
    [queryClient, scopeKey, currentUserUuid, setStatus, setProgress, remove],
  );

  /** Stages files as pending bubbles and starts uploading them immediately. */
  const sendAll = useCallback(
    (channelUuid: string, caption: string, drafts: AttachmentDraft[]) => {
      const queued = enqueue(channelUuid, caption, drafts);
      queued.forEach((upload) => void send(upload));
    },
    [enqueue, send],
  );

  return { send, sendAll };
}
