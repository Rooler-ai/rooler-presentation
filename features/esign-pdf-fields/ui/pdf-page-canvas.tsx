"use client";

import { useEffect, useRef } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";

import { logger } from "@/shared/lib";

const isCancelled = (error: unknown) =>
  error instanceof Error && error.name === "RenderingCancelledException";

/**
 * One PDF page drawn on a canvas `width` CSS pixels wide (sharp on HiDPI
 * screens). A re-render cancels the one in flight.
 */
export function PdfPageCanvas({
  doc,
  pageNumber,
  width,
}: {
  doc: PDFDocumentProxy;
  pageNumber: number;
  width: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width <= 0) return;
    let cancelled = false;
    let task: RenderTask | null = null;

    (async () => {
      try {
        const page = await doc.getPage(pageNumber);
        if (cancelled) return;
        const scale = width / page.getViewport({ scale: 1 }).width;
        const viewport = page.getViewport({ scale: scale * (window.devicePixelRatio || 1) });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        task = page.render({ canvas, viewport });
        await task.promise;
      } catch (error) {
        if (cancelled || isCancelled(error)) return;
        logger.captureException(error, { source: "esign-pdf-fields", pageNumber });
      }
    })();

    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, pageNumber, width]);

  return <canvas ref={canvasRef} aria-hidden className="block h-full w-full" />;
}
