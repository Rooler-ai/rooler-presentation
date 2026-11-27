type Pdfjs = typeof import("pdfjs-dist");

let pdfjsPromise: Promise<Pdfjs> | null = null;

/**
 * pdf.js, loaded on the client only (call it from an effect). The worker is
 * referenced with `new URL(…, import.meta.url)` — a literal Turbopack rewrites
 * at build time into a hashed `/_next/static/media/pdf.worker.min.*.mjs`
 * asset, so nothing is copied to `public/` and the worker always matches the
 * installed `pdfjs-dist`.
 */
export function loadPdfjs(): Promise<Pdfjs> {
  pdfjsPromise ??= import("pdfjs-dist")
    .then((pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url,
      ).toString();
      return pdfjs;
    })
    .catch((error: unknown) => {
      pdfjsPromise = null;
      throw error;
    });
  return pdfjsPromise;
}
