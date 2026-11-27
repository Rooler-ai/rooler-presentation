"use client";

import { AlertCircle, FileIcon, Play } from "lucide-react";

import { formatFileSize, hasVisibleText, type PendingUpload } from "@/features/app-chat";
import { cn } from "@/shared/lib/cn";

export interface AppChatPendingUploadProps {
  upload: PendingUpload;
  onRetry: () => void;
}

const MEDIA_WIDTH = 220;

/**
 * A file that is on its way up. Rendered at the bottom of the thread beside the
 * delivered messages, always on the own-message side, with the LOCAL preview —
 * the operator sees the photo the instant they hit send, not when the server
 * answers.
 */
export function AppChatPendingUpload({ upload, onRetry }: AppChatPendingUploadProps) {
  const { draft, status, progress, caption } = upload;
  const failed = status === "failed";
  const percent = Math.round(progress * 100);

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={failed ? onRetry : undefined}
        disabled={!failed}
        style={{ width: MEDIA_WIDTH }}
        className="relative overflow-hidden rounded-[14px] bg-neutral-900 text-white"
      >
        {draft.kind === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={draft.previewUrl} alt="" className="h-auto w-full object-cover opacity-70" />
        ) : draft.kind === "video" ? (
          // The first frame is a better local preview than a flat tile, and it
          // costs nothing — the file is already on this machine.
          <video
            src={draft.previewUrl}
            muted
            className="h-[132px] w-full object-cover opacity-70"
          />
        ) : (
          <div className="flex h-[88px] items-center gap-2 px-3">
            <FileIcon className="h-5 w-5 shrink-0" />
            <span className="flex min-w-0 flex-col text-left">
              <span className="truncate text-sm">{draft.name}</span>
              <span className="text-[11px] text-white/70">{formatFileSize(draft.size)}</span>
            </span>
          </div>
        )}

        <span
          className={cn(
            "absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/45 text-xs",
          )}
        >
          {failed ? (
            <>
              <AlertCircle className="h-5 w-5" />
              <span>Not delivered · click to retry</span>
            </>
          ) : (
            <>
              {draft.kind === "video" ? <Play className="h-5 w-5 fill-current" /> : null}
              <span className="tabular-nums">{percent > 0 ? `${percent}%` : "Sending…"}</span>
            </>
          )}
        </span>
      </button>

      {hasVisibleText(caption) ? (
        <p className="max-w-[80%] whitespace-pre-wrap break-words rounded-[18px] bg-primary/70 px-3.5 py-2 text-sm text-white">
          {caption}
        </p>
      ) : null}
    </div>
  );
}
