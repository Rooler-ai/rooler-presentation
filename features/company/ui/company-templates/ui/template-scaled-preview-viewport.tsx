"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

const defaultViewportClassName =
  "h-[min(52svh,520px)] w-full overflow-auto rounded-lg bg-muted/30 sm:h-[min(56svh,580px)] lg:h-[min(58svh,640px)]";

export type TemplateScaledPreviewViewportProps = {
  children: ReactNode;
  /** For label association (`htmlFor`) in configure flows */
  scrollRegionId?: string;
  ariaLabel?: string;
  viewportClassName?: string;
  outerClassName?: string;
  /** How to scale the inner layout to the viewport. */
  fitMode?: "contain" | "width";
};

/** Shrinks preview via CSS scale so it fits the box; inner layout stays at full design size. */
export const TemplateScaledPreviewViewport = ({
  children,
  scrollRegionId,
  ariaLabel = "Template layout preview",
  viewportClassName = defaultViewportClassName,
  outerClassName,
  fitMode = "contain",
}: TemplateScaledPreviewViewportProps) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [{ iw, ih, s }, setFit] = useState({ iw: 0, ih: 0, s: 1 });

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const measureRoot = measureRef.current;
    if (!viewport || !measureRoot) return;

    const compute = () => {
      const cw = viewport.clientWidth;
      const nextIw = measureRoot.scrollWidth;
      const nextIh = measureRoot.scrollHeight;

      if (!cw || !nextIw || !nextIh) return;

      const nextS =
        fitMode === "width"
          ? Math.min(1, cw / nextIw)
          : (() => {
              const ch = viewport.clientHeight;
              if (!ch) return 1;
              const ratio = Math.min(cw / nextIw, ch / nextIh);
              return ratio >= 1 ? 1 : ratio * 0.96;
            })();
      setFit({ iw: nextIw, ih: nextIh, s: nextS });
    };

    compute();

    const ro = new ResizeObserver(() => {
      requestAnimationFrame(compute);
    });
    ro.observe(viewport);
    ro.observe(measureRoot);

    return () => ro.disconnect();
  }, [fitMode]);

  const clipW = iw * s;
  const clipH = ih * s;
  const hasFit = clipW > 0 && clipH > 0;

  return (
    <div
      className={cn(
        "rounded-xl border border-border/80 bg-muted/25 p-3 shadow-inner sm:p-4",
        outerClassName,
      )}
    >
      <div
        ref={viewportRef}
        id={scrollRegionId}
        className={viewportClassName}
        tabIndex={0}
        aria-label={ariaLabel}
      >
        <div
          className="mx-auto overflow-hidden rounded-lg bg-background/25 ring-1 ring-border/35"
          style={
            hasFit
              ? { width: clipW, height: clipH }
              : { minHeight: 120, width: "fit-content", maxWidth: "100%" }
          }
        >
          <div
            className="[&_[class*='-layout-scope']]:max-h-none [&_[class*='-layout-scope']]:overflow-visible"
            style={hasFit ? { transform: `scale(${s})`, transformOrigin: "top left" } : undefined}
          >
            <div ref={measureRef} className="w-fit">
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
