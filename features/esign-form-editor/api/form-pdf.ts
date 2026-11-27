import { eSignGetFormPdf, eSignPreviewUnsavedForm } from "@/shared/api/generated/e-sign/e-sign";
import type { EsignFormCreate } from "@/shared/api/generated/models";
import { readBlobErrorBody } from "@/shared/lib";

/** The generated PDF calls are typed `unknown`; with `responseType: "blob"` they resolve a Blob. */
async function asBlob(request: Promise<unknown>): Promise<Blob> {
  try {
    return (await request) as Blob;
  } catch (error) {
    // The error body is a Blob too — parse it so its `detail` reaches the UI.
    await readBlobErrorBody(error);
    throw error;
  }
}

/** `GET /esign/forms/{uuid}/pdf` — with each field's label in its box (default `preview=true`). */
export const fetchEsignFormPdf = (formUuid: string, signal?: AbortSignal) =>
  asBlob(eSignGetFormPdf(formUuid, undefined, { responseType: "blob", signal }));

/** `POST /esign/forms/preview` — the PDF of unsaved typed text (the live preview). */
export const fetchEsignFormPreview = (body: EsignFormCreate, signal?: AbortSignal) =>
  asBlob(eSignPreviewUnsavedForm(body, { responseType: "blob", signal }));
