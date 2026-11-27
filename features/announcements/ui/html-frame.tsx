"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { cn } from "@/shared/lib/cn";

import { FRAME_TOKENS, buildFrameDocument, parseFrameMessage } from "../model/html-frame";

type FrameTheme = { tokens: Record<string, string>; colorScheme: "light" | "dark" };

/** The page's colours and scheme as they are now (the theme is a class on `<html>`). */
const readTheme = (): FrameTheme => ({
  tokens: readTokens(),
  colorScheme: document.documentElement.classList.contains("dark") ? "dark" : "light",
});

function readTokens(): Record<string, string> {
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(
    FRAME_TOKENS.map((name) => [name, style.getPropertyValue(name).trim()] as const).filter(
      ([, value]) => value,
    ),
  );
}

export type HtmlFrameProps = {
  html: string;
  /** The tallest the content may make the frame; past it the frame scrolls. */
  maxHeight: number;
  /**
   * Set = the frame is as wide as its content asks, up to this many pixels
   * (the modal). Unset = it fills its container's width (banner, corner).
   */
  fitMaxWidth?: number;
  /** The first size has arrived: the container can be shown at its real size. */
  onMeasured?: () => void;
  onClose: () => void;
  /** A checked address: a path of the app, or an outside `https://` one (`external`). */
  onOpen: (href: string, external: boolean) => void;
  className?: string;
};

/**
 * The author's HTML in a sandboxed frame (`model/html-frame.ts` has the
 * contract). The sandbox has no `allow-same-origin`: the markup cannot read the
 * app's cookies, storage or page, and it cannot navigate or open a window. The frame is as tall as its
 * content says, up to `maxHeight`, and follows the app's theme.
 */
export function HtmlFrame({
  html,
  maxHeight,
  fitMaxWidth,
  onMeasured,
  onClose,
  onOpen,
  className,
}: HtmlFrameProps) {
  const frameId = useId();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(0);
  // The content's own width, once it has said it (only when fitting the content).
  const [width, setWidth] = useState<number | null>(null);
  const fitContent = fitMaxWidth !== undefined;
  // The tokens are the page's computed colours: read after mount, and again
  // whenever the theme class on <html> flips.
  const [theme, setTheme] = useState<FrameTheme | null>(null);

  useEffect(() => {
    // Keep the same object while nothing changed: a new one rebuilds the frame's
    // document, and other code touches `<html>`'s class too (dialogs, scroll locks).
    const sync = () =>
      setTheme((previous) => {
        const next = readTheme();
        return previous && JSON.stringify(previous) === JSON.stringify(next) ? previous : next;
      });
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      // The frame's origin is "null" (sandboxed), so the sender is told apart by
      // its window, not by `event.origin`.
      if (event.source !== frameRef.current?.contentWindow) return;
      const message = parseFrameMessage(event.data, frameId, window.location.origin);
      if (!message) return;
      if (message.type === "height") {
        setHeight(message.height);
        // The first answer sets the width; later ones only change the height —
        // once the frame is as wide as its content, the content can only report
        // that same width back.
        if (message.width) setWidth((previous) => previous ?? message.width ?? null);
        onMeasured?.();
      } else if (message.action === "close") onClose();
      else onOpen(message.href, message.external);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [frameId, onClose, onOpen, onMeasured]);

  const srcDoc = useMemo(
    // A nonce of this render's own: the frame's CSP runs the bridge and nothing else.
    () =>
      theme
        ? buildFrameDocument(
            html,
            frameId,
            theme.tokens,
            crypto.randomUUID(),
            theme.colorScheme,
            fitContent,
          )
        : undefined,
    [html, frameId, theme, fitContent],
  );

  if (!srcDoc) return null;

  return (
    <iframe
      ref={frameRef}
      title="Announcement"
      srcDoc={srcDoc}
      // Only `allow-scripts`, for the bridge — never with `allow-same-origin`. No
      // popups and no top navigation: a link is handed to `onOpen`, which checks it.
      sandbox="allow-scripts"
      className={cn("block border-0 bg-transparent", !fitContent && "w-full", className)}
      // Never zero: a frame with no area is paused by the browser and would never
      // report its height. One pixel is enough to keep it running until it does.
      style={{
        height: Math.max(1, Math.min(height, maxHeight)),
        // Fitting the content: start at the widest allowed, so the content lays
        // out as it wants, then take the width it reports.
        ...(fitContent ? { width: Math.min(width ?? fitMaxWidth, fitMaxWidth) } : {}),
      }}
    />
  );
}
