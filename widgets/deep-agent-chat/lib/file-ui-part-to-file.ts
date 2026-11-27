import type { FileUIPart } from "ai";

/**
 * `PromptInput` hands its submit handler `FileUIPart[]` — `url` is a `data:`
 * URL (blob URLs get converted to data URLs internally before `onSubmit`
 * fires). The deep-agent upload endpoint (`POST /api/v1/ai/attachments`)
 * wants real `Blob`s over multipart, so this reverses that conversion.
 */
export async function fileUIPartToFile(part: FileUIPart): Promise<File> {
  const response = await fetch(part.url);
  // A `data:`/`blob:` fetch can still fail (revoked blob URL, oversized data URL);
  // without this the caller uploaded an empty file (F101).
  if (!response.ok) throw new Error(`Attachment could not be read (${response.status})`);
  const blob = await response.blob();
  return new File([blob], part.filename ?? "attachment", { type: part.mediaType });
}
