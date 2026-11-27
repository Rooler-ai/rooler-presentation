"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { getApiErrorMessage } from "@/shared/lib/errors";
import { logger } from "@/shared/lib/logger";
import { Button } from "@/shared/ui/components/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/shared/ui/components/sheet";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconDownload01, IconRefreshCw, IconShare06 } from "@/shared/ui/icons";

export interface PdfViewerSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Sub-heading under the title — usually what the document is for. */
  description?: string;
  /**
   * Loads the document. Called on every open (and on retry) so the sheet never
   * shows a stale render; the caller owns auth, endpoint and query params.
   */
  fetchPdf: () => Promise<Blob>;
  /** Basename for the download, without the `.pdf` extension. */
  downloadFileName?: string;
}

/**
 * Renders a PDF in a right-side sheet through the browser's built-in viewer.
 *
 * The document is fetched as a `Blob` by the caller's authenticated client and
 * handed to an `<iframe>` as an object URL. A hosted viewer (Google Docs
 * `?url=`, a pdf.js CDN build) is not an option here: those fetch the file
 * themselves and every PDF in this app sits behind a bearer token and a company
 * header. The native viewer needs no third party and already has zoom / print /
 * page controls.
 *
 * The object URL is revoked whenever it is replaced and on unmount — an
 * unrevoked blob URL pins the whole document in memory for the life of the tab.
 */
export function PdfViewerSheet({
  open,
  onOpenChange,
  title,
  description,
  fetchPdf,
  downloadFileName,
}: PdfViewerSheetProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  // Kept in a ref so cleanup can revoke the current URL without re-running the
  // effect (and re-fetching) every time the URL changes.
  const objectUrlRef = useRef<string | null>(null);
  const setDocumentUrl = useCallback((next: string | null) => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = next;
    setObjectUrl(next);
  }, []);

  useEffect(() => () => setDocumentUrl(null), [setDocumentUrl]);

  useEffect(() => {
    if (!open) {
      setDocumentUrl(null);
      setError(null);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setError(null);

    void fetchPdf()
      .then((blob) => {
        if (cancelled) return;
        // Some endpoints stream a PDF without labelling it; force the type so
        // the native viewer renders rather than offering a download.
        const pdf =
          blob.type === "application/pdf" ? blob : new Blob([blob], { type: "application/pdf" });
        setDocumentUrl(URL.createObjectURL(pdf));
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        // No-op for the request failure the interceptor reported; the only
        // report for a local throw (blob handling) — the sheet shows the reason inline (F110).
        logger.captureException(cause, { source: "pdf-viewer-sheet" });
        setError(getApiErrorMessage(cause, "Could not load the PDF."));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, fetchPdf, reloadToken, setDocumentUrl]);

  const handleDownload = () => {
    if (!objectUrl) return;
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = `${downloadFileName?.trim() || title}.pdf`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 !max-w-3xl">
        {/* `mt-6` drops the title below the sheet's built-in close arrow
            (absolute left-4 top-4) — the offset every other drawer uses. */}
        <SheetHeader className="mt-6 shrink-0 space-y-1 border-b px-5 py-4 text-left">
          <SheetTitle className="truncate">{title}</SheetTitle>
          {description ? (
            <SheetDescription className="truncate">{description}</SheetDescription>
          ) : null}
        </SheetHeader>

        <div className="flex shrink-0 items-center gap-2 border-b px-5 py-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8"
            disabled={!objectUrl}
            onClick={handleDownload}
          >
            <IconDownload01 className="size-4" aria-hidden />
            Download
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8"
            disabled={!objectUrl}
            onClick={() => {
              if (objectUrl) window.open(objectUrl, "_blank", "noopener,noreferrer");
            }}
          >
            <IconShare06 className="size-4" aria-hidden />
            Open in new tab
          </Button>
        </div>

        <div className="min-h-0 flex-1 bg-surface-secondary">
          {isLoading ? (
            <div className="flex h-full flex-col gap-3 p-6">
              <Skeleton className="h-8 w-1/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="min-h-0 flex-1" />
            </div>
          ) : error ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
              <p className="text-sm text-label-secondary">{error}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8"
                onClick={() => setReloadToken((token) => token + 1)}
              >
                <IconRefreshCw className="size-4" aria-hidden />
                Try again
              </Button>
            </div>
          ) : objectUrl ? (
            <iframe src={objectUrl} title={title} className="size-full border-0" />
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
