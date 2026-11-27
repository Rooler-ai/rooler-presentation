"use client";

import * as React from "react";
import { AlertCircle, FileIcon, Play } from "lucide-react";

import {
  attachmentObjectUrl,
  formatFileSize,
  kindFromMime,
  type FileSummary,
} from "@/features/app-chat";
import { cn } from "@/shared/lib/cn";
import { logger, saveObjectUrl } from "@/shared/lib";
import { Spinner } from "@/shared/ui/components/spinner";

import { MediaViewer } from "./media-viewer";

export interface AppChatAttachmentProps {
  file: FileSummary;
  isOwn: boolean;
}

/** Preview width shared by every media bubble, so a thread reads as one column. */
const MEDIA_WIDTH = 220;

type LoadState = "idle" | "loading" | "ready" | "failed";

/**
 * One attachment inside a message bubble. What it renders is decided purely by
 * MIME: images load eagerly so the photo is simply there, video and file tiles
 * wait for a click — a video is orders of magnitude heavier and may never be
 * opened.
 */
export function AppChatAttachment({ file, isOwn }: AppChatAttachmentProps) {
  const kind = kindFromMime(file.content_type);
  const [state, setState] = React.useState<LoadState>("idle");
  const [url, setUrl] = React.useState<string | null>(null);
  const [viewerOpen, setViewerOpen] = React.useState(false);

  const load = React.useCallback(async (): Promise<string | null> => {
    setState("loading");
    try {
      const objectUrl = await attachmentObjectUrl(file);
      setUrl(objectUrl);
      setState("ready");
      return objectUrl;
    } catch (error) {
      // No-op for the HTTP failure (interceptor); the only report for a local
      // throw (object URL). The tile itself shows "failed · click to retry" (F115).
      logger.captureException(error, {
        source: "app-chat/attachment-load",
        fileUuid: file.uuid,
        contentType: file.content_type,
        size: file.file_size,
      });
      setState("failed");
      return null;
    }
  }, [file]);

  // Images only — see the comment on the component.
  React.useEffect(() => {
    if (kind === "image" && state === "idle") void load();
  }, [kind, state, load]);

  const openOrLoad = async () => {
    const objectUrl = url ?? (await load());
    if (!objectUrl) return;
    if (kind === "file") {
      saveObjectUrl(objectUrl, file.original_filename);
      return;
    }
    setViewerOpen(true);
  };

  if (kind === "file") {
    return (
      <button
        type="button"
        onClick={() => void openOrLoad()}
        className={cn(
          "flex w-full items-center gap-2 rounded-[14px] border px-3 py-2 text-left transition-colors",
          isOwn ? "border-white/30 bg-white/10" : "border-line bg-surface-card hover:bg-surface",
        )}
      >
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full",
            isOwn ? "bg-white/20 text-white" : "bg-surface text-label-secondary",
          )}
        >
          {state === "loading" ? (
            <Spinner className="size-4" />
          ) : state === "failed" ? (
            <AlertCircle className="h-4 w-4" />
          ) : (
            <FileIcon className="h-4 w-4" />
          )}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className={cn("truncate text-sm", isOwn ? "text-white" : "text-label")}>
            {file.original_filename}
          </span>
          <span className={cn("text-[11px]", isOwn ? "text-white/70" : "text-label-tertiary")}>
            {state === "failed"
              ? "Download failed · click to retry"
              : formatFileSize(file.file_size)}
          </span>
        </span>
      </button>
    );
  }

  if (kind === "video") {
    return (
      <>
        <button
          type="button"
          onClick={() => void openOrLoad()}
          style={{ width: MEDIA_WIDTH }}
          className="relative flex h-[132px] items-center justify-center overflow-hidden rounded-[14px] bg-neutral-900 text-white"
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-white/20">
            {state === "loading" ? (
              <Spinner className="size-5" />
            ) : state === "failed" ? (
              <AlertCircle className="h-5 w-5" />
            ) : (
              <Play className="h-5 w-5 fill-current" />
            )}
          </span>
          <span className="absolute inset-x-0 bottom-0 truncate bg-black/40 px-2 py-1 text-left text-[11px]">
            {state === "failed" ? "Download failed · tap to retry" : file.original_filename}
          </span>
        </button>

        {viewerOpen && url ? (
          <MediaViewer
            filename={file.original_filename}
            objectUrl={url}
            onClose={() => setViewerOpen(false)}
          >
            <video src={url} controls autoPlay className="max-h-full max-w-full rounded-lg" />
          </MediaViewer>
        ) : null}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void openOrLoad()}
        disabled={state === "loading"}
        style={{ width: MEDIA_WIDTH }}
        className="relative flex min-h-[132px] items-center justify-center overflow-hidden rounded-[14px] bg-surface-card"
      >
        {state === "ready" && url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt={file.original_filename}
            className="h-auto w-full rounded-[14px] object-cover"
          />
        ) : state === "failed" ? (
          <span className="flex flex-col items-center gap-1 p-4 text-label-tertiary">
            <AlertCircle className="h-5 w-5" />
            <span className="text-[11px]">Couldn&apos;t load · click to retry</span>
          </span>
        ) : (
          <Spinner />
        )}
      </button>

      {viewerOpen && url ? (
        <MediaViewer
          filename={file.original_filename}
          objectUrl={url}
          onClose={() => setViewerOpen(false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt={file.original_filename}
            className="max-h-full max-w-full rounded-lg object-contain"
          />
        </MediaViewer>
      ) : null}
    </>
  );
}
