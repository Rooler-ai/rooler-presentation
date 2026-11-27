"use client";

import { useEffect, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";

import { logger } from "@/shared/lib";

import { loadPdfjs } from "../lib/load-pdfjs";
import type { PageSize } from "../lib/placement";

export interface PdfDocumentState {
  doc: PDFDocumentProxy | null;
  /** Each page's size in PDF points at scale 1, in page order. */
  pages: PageSize[];
  failed: boolean;
}

/**
 * Opens a PDF blob with pdf.js (client only) and reads every page's size.
 * The previous document stays on screen until the next one is open, and is
 * destroyed once it has been replaced (or on unmount).
 */
export function usePdfDocument(blob: Blob | undefined): PdfDocumentState {
  const [state, setState] = useState<PdfDocumentState>({ doc: null, pages: [], failed: false });
  // pdf.js v6 destroys a document through the task that loaded it.
  const [openTask, setOpenTask] = useState<PDFDocumentLoadingTask | null>(null);

  useEffect(() => {
    if (!blob) return;
    let cancelled = false;
    let adopted = false;
    let task: PDFDocumentLoadingTask | null = null;

    (async () => {
      try {
        const pdfjs = await loadPdfjs();
        // A fresh buffer every time: the worker takes (detaches) the one it gets.
        const data = new Uint8Array(await blob.arrayBuffer());
        if (cancelled) return;
        task = pdfjs.getDocument({ data });
        const doc = await task.promise;
        const pages: PageSize[] = [];
        for (let n = 1; n <= doc.numPages; n += 1) {
          const viewport = (await doc.getPage(n)).getViewport({ scale: 1 });
          pages.push({ width: viewport.width, height: viewport.height });
        }
        if (cancelled) return;
        adopted = true;
        setOpenTask(task);
        setState({ doc, pages, failed: false });
      } catch (error) {
        if (cancelled) return;
        logger.captureException(error, { source: "esign-pdf-fields" });
        setState({ doc: null, pages: [], failed: true });
      }
    })();

    return () => {
      cancelled = true;
      // An adopted document is destroyed by the effect below, once replaced.
      if (task && !adopted) void task.destroy();
    };
  }, [blob]);

  // Runs after the pages' own cleanups (their render tasks are cancelled first).
  useEffect(() => {
    return () => {
      if (openTask) void openTask.destroy();
    };
  }, [openTask]);

  return state;
}
