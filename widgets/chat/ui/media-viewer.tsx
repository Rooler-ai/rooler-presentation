"use client";

import * as React from "react";
import { Download, X } from "lucide-react";

import { saveObjectUrl } from "@/shared/lib";

export interface MediaViewerProps {
  /** Shown in the header and used as the saved file's name. */
  filename: string;
  /** Local bytes — every chat attachment is fetched through the API client first. */
  objectUrl: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Full-screen viewer for a chat attachment, shared by every section of the
 * panel — App chat and Telegram open a photo the same way rather than one
 * showing an overlay and the other throwing the browser at a new tab.
 *
 * The bytes are already local, so seeking a video is instant and saving costs
 * nothing more. Escape and a click on the backdrop close it.
 */
export function MediaViewer({ filename, objectUrl, onClose, children }: MediaViewerProps) {
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal
      aria-label={filename}
      className="fixed inset-0 z-50 flex flex-col bg-black/90"
      onClick={onClose}
    >
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 text-white">
        <span className="min-w-0 truncate text-sm">{filename}</span>
        <span className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              saveObjectUrl(objectUrl, filename);
            }}
            aria-label="Save file"
            className="flex size-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
          >
            <Download className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close viewer"
            className="flex size-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
        </span>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-4">
        {/* The guard hugs the media itself, not the centring box — that box
            fills the whole backdrop, so guarding it swallowed every click on
            the dark area and the viewer could never be dismissed. */}
        <div className="flex max-h-full max-w-full" onClick={(event) => event.stopPropagation()}>
          {children}
        </div>
      </div>
    </div>
  );
}
