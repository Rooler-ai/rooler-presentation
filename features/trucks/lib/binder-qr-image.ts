/**
 * The sticker's QR as an image file — the on-screen card turned into a PNG
 * that can be saved or shared from the browser, laid out like the printed
 * card: the QR, "Truck {n}" and "Scan for this truck's documents".
 *
 * Canvas pixels take literal colours: print black on white, whatever the app's
 * theme, because a phone camera needs that contrast (design tokens don't
 * reach a canvas).
 */

const INK = "#000000";
const PAPER = "#ffffff";
const MUTED = "#555555";

/** Pixel size of the exported image's QR — sharp when printed or zoomed. */
const QR_PX = 960;
const PAD = 64;
const TEXT_BLOCK = 240;

/** `truck-226-binder-qr.png` — the truck's number, or its uuid when it has none. */
export const binderQrFilename = (truckNumber: string, truckUuid: string): string =>
  `truck-${truckNumber.trim() || truckUuid}-binder-qr.png`;

/** The share sheet's title and line. */
export const binderQrShareText = (truckNumber: string) => ({
  title: truckNumber ? `Truck ${truckNumber} binder QR` : "Truck binder QR",
  text: "Scan for this truck's documents.",
});

const loadSvgImage = (svg: SVGSVGElement): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const markup = new XMLSerializer().serializeToString(svg);
    const url = URL.createObjectURL(new Blob([markup], { type: "image/svg+xml;charset=utf-8" }));
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Couldn't draw the QR code"));
    };
    image.src = url;
  });

/** Draws the on-screen QR `svg` onto a card-like canvas and returns it as a PNG. */
export async function binderQrPng(svg: SVGSVGElement, truckNumber: string): Promise<Blob> {
  const image = await loadSvgImage(svg);
  const canvas = document.createElement("canvas");
  canvas.width = QR_PX + PAD * 2;
  canvas.height = QR_PX + PAD * 2 + TEXT_BLOCK;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas isn't available");

  context.fillStyle = PAPER;
  context.fillRect(0, 0, canvas.width, canvas.height);
  // The SVG is vector: scaling it up keeps the modules sharp.
  context.imageSmoothingEnabled = false;
  context.drawImage(image, PAD, PAD, QR_PX, QR_PX);

  const centre = canvas.width / 2;
  const textTop = PAD + QR_PX;
  context.textAlign = "center";
  context.textBaseline = "top";
  context.fillStyle = INK;
  context.font = "bold 96px system-ui, -apple-system, Segoe UI, sans-serif";
  context.fillText(truckNumber ? `Truck ${truckNumber}` : "Truck", centre, textTop + 24);
  context.fillStyle = MUTED;
  context.font = "500 48px system-ui, -apple-system, Segoe UI, sans-serif";
  context.fillText("Scan for this truck's documents", centre, textTop + 148);

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Couldn't make the image"))),
      "image/png",
    ),
  );
}

/** A user closing the share sheet isn't an error. */
export const isShareAbort = (error: unknown): boolean =>
  error instanceof DOMException && error.name === "AbortError";
