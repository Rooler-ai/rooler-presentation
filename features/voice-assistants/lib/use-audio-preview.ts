"use client";

import { useCallback, useEffect, useRef, useState, type ComponentProps } from "react";

import { resolveApiUrl } from "@/shared/api/resolve-api-url";

/**
 * One shared `<audio>` for a list of voice samples: fetched on click, never
 * preloaded, and only one plays at a time. `preview_url` is API-relative
 * and is resolved here. A rapid play→pause raises `AbortError` — the
 * browser reporting that we cancelled our own request, not a failure.
 *
 * Render `<audio {...audioProps} />` once, then `toggle(id, url)` per row.
 */
export function useAudioPreview() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const stop = useCallback(() => {
    audioRef.current?.pause();
    setPlayingId(null);
  }, []);

  const toggle = useCallback(
    async (id: string, previewUrl: string | null | undefined) => {
      const el = audioRef.current;
      if (!el || !previewUrl) return;
      if (playingId === id) {
        stop();
        return;
      }
      el.pause();
      el.src = resolveApiUrl(previewUrl);
      try {
        await el.play();
        setPlayingId(id);
      } catch (err) {
        if ((err as DOMException)?.name !== "AbortError") setPlayingId(null);
      }
    },
    [playingId, stop],
  );

  // Unmount must not leave a sample playing.
  useEffect(() => () => audioRef.current?.pause(), []);

  const audioProps: ComponentProps<"audio"> = {
    ref: audioRef,
    preload: "none",
    onEnded: () => setPlayingId(null),
    onError: () => setPlayingId(null),
    className: "hidden",
  };

  return { playingId, toggle, stop, audioProps };
}
