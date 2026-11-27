"use client";
/**
 * A real app page on a slide: the page runs in an iframe at its natural size
 * (default 1600×1000, the size the app is designed at) and is scaled to fill
 * the box. `view` moves a camera over it — pan to a region and zoom in — and
 * `send` drives the page through the embed bridge (click, hover, scroll).
 */
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { cn } from "@/shared/lib/cn";

export type ScreenCommand =
  | { op: "click" | "hover" | "unhover" | "focus"; selector: string; index?: number }
  | { op: "scroll"; selector?: string; top?: number; left?: number; behavior?: ScrollBehavior }
  | { op: "class"; selector: string; add?: string; remove?: string }
  | { op: "keydown"; key: string }
  | { op: "clickText"; text: string; within?: string };

/** A region of the page (natural px) to fill the box's width with. */
export type ScreenRegion = { x: number; y: number; w: number };

export type ScreenView = {
  /** Point of the page (natural px) placed at the box's top-left. */
  x?: number;
  y?: number;
  /** Extra zoom on top of fit-to-width. */
  zoom?: number;
};

export type AppScreenHandle = { send: (cmd: ScreenCommand) => void; ready: () => boolean };

type Props = {
  path: string;
  /** Natural page width in px; the page is laid out at this width and scaled to the box. */
  width?: number;
  /** Natural page height; default: whatever fills the box at `width`. */
  height?: number;
  view?: ScreenView;
  /** Shorthand for a view: show this region, filling the box's width. */
  region?: ScreenRegion;
  className?: string;
  /** Fade the page into the card at the bottom/right edges. */
  dissolve?: boolean;
  onReady?: () => void;
};

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export const AppScreen = forwardRef<AppScreenHandle, Props>(function AppScreen(
  { path, width = 1600, height: fixedHeight, view: viewProp, region, className, dissolve, onReady },
  ref,
) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [fit, setFit] = useState(1);
  const [boxHeight, setBoxHeight] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const isReady = useRef(false);
  const queue = useRef<ScreenCommand[]>([]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setFit(entry!.contentRect.width / width);
      setBoxHeight(entry!.contentRect.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.data?.deckEmbed !== "ready") return;
      isReady.current = true;
      setLoaded(true);
      onReady?.();
      for (const cmd of queue.current.splice(0)) frame.current?.contentWindow?.postMessage({ deck: true, ...cmd }, "*");
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onReady]);

  useImperativeHandle(ref, () => ({
    send: (cmd) => {
      if (!isReady.current) queue.current.push(cmd);
      else frame.current?.contentWindow?.postMessage({ deck: true, ...cmd }, "*");
    },
    ready: () => isReady.current,
  }));

  const view = region ? { x: region.x, y: region.y, zoom: width / region.w } : viewProp;
  const zoom = view?.zoom ?? 1;
  // Page height: fixed, or tall enough to fill the box at the current fit.
  const height = fixedHeight ?? Math.max(600, Math.round(boxHeight / Math.max(fit, 0.01)));
  const s = fit * zoom;

  return (
    <div
      ref={box}
      className={cn("relative h-full w-full overflow-hidden bg-surface", dissolve && "deck-dissolve", className)}
    >
      <motion.div
        className="absolute top-0 left-0 origin-top-left"
        style={{ width, height }}
        initial={false}
        animate={{ x: -(view?.x ?? 0) * s, y: -(view?.y ?? 0) * s, scale: s, opacity: loaded ? 1 : 0 }}
        transition={{ duration: 0.9, ease: EASE_OUT, opacity: { duration: 0.4 } }}
      >
        <iframe
          ref={frame}
          src={path}
          title={path}
          className="pointer-events-none block border-0"
          style={{ width, height }}
          tabIndex={-1}
        />
      </motion.div>
    </div>
  );
});
