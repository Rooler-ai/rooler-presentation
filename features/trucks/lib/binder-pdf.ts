import {
  fleetBindersDownloadAllCards,
  fleetBindersDownloadCard,
} from "@/shared/api/generated/fleet-binders/fleet-binders";
import { readBlobErrorBody, saveObjectUrl } from "@/shared/lib";

/**
 * The QR card PDFs (§38). The generated functions are typed `void` and don't
 * ask for a blob, so the request passes `responseType: "blob"` itself; an
 * error body then arrives as a Blob too (409 "can't print again, replace the
 * code", 413 "more than one PDF holds (300)", 503) and is parsed back so
 * `showApiErrorToast` shows the backend's sentence. Callers catch and toast.
 */
async function savePdf(request: Promise<unknown>, filename: string): Promise<void> {
  let blob: Blob;
  try {
    blob = (await request) as Blob;
  } catch (error) {
    await readBlobErrorBody(error);
    throw error;
  }
  const url = URL.createObjectURL(blob);
  try {
    saveObjectUrl(url, filename);
  } finally {
    // Give the browser a tick to start the download before the URL goes.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/** One truck's card. The first download creates the truck's code (`truck:update`). */
export const downloadBinderCardPdf = (truckUuid: string, truckNumber: string | null) =>
  savePdf(
    fleetBindersDownloadCard(truckUuid, { responseType: "blob" }),
    `binder-card-truck-${truckNumber?.trim() || truckUuid}.pdf`,
  );

/** Every truck's card in one PDF (synchronous, 300 trucks at most — 413 above). */
export const downloadAllBinderCardsPdf = () =>
  savePdf(fleetBindersDownloadAllCards({ responseType: "blob" }), "binder-qr-cards.pdf");
