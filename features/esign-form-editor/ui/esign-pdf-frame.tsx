"use client";

import { Skeleton } from "@/shared/ui/components/skeleton";
import { cn } from "@/shared/lib/cn";

import { useObjectUrl } from "../hooks/use-object-url";

export interface EsignPdfFrameProps {
  blob: Blob | null | undefined;
  title: string;
  isLoading?: boolean;
  /** The backend's sentence when the PDF couldn't be rendered. */
  error?: string | null;
  className?: string;
}

/**
 * A PDF through the browser's own viewer: the Blob (fetched with the app's
 * auth) as an object URL in an iframe.
 */
export function EsignPdfFrame({ blob, title, isLoading, error, className }: EsignPdfFrameProps) {
  const url = useObjectUrl(blob);
  return (
    <div className={cn("relative flex min-h-0 flex-1 flex-col", className)}>
      {url ? (
        <iframe
          title={title}
          src={url}
          className="min-h-0 w-full flex-1 rounded-lg border border-line"
        />
      ) : isLoading ? (
        <Skeleton className="min-h-0 w-full flex-1 rounded-lg" />
      ) : (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-line p-6 text-center text-sm text-label-tertiary">
          {error ? null : "The preview appears here."}
        </div>
      )}
      {error ? (
        <p
          role="alert"
          className="mt-2 rounded-lg bg-accent-red/10 px-3 py-2 text-sm text-accent-red"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
