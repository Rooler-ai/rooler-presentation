"use client";

import { useEffect, useState } from "react";

/**
 * An object URL for `blob`, revoked when the blob is replaced and on unmount —
 * an unrevoked blob URL pins the whole PDF in memory for the life of the tab.
 */
export function useObjectUrl(blob: Blob | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}
