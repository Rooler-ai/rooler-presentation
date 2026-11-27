import type { DocumentUploadBody } from "@/entities/document-slots";
import type { BinderDocumentRead, BinderGroupRead } from "@/shared/api/generated/models";
import type { BinderUploadFormValues } from "@/shared/schemas";

/**
 * Pure helpers of the truck page's binder documents (§38,
 * `docs/guides/fleet/03-binders.md`): which groups show, whether a row can
 * take a file, and the upload form's values in and out.
 */

/**
 * State permits aren't tracked yet (§37): the group is always empty, and
 * uploading `state_permit` answers 409 — it is never offered.
 */
export const BINDER_PERMITS_GROUP = "permits";
const NO_UPLOAD_TYPES = new Set(["state_permit"]);

/** The server's groups in its order; an empty one is dropped, except permits, whose note says why it's empty. */
export const visibleBinderGroups = (groups: readonly BinderGroupRead[]): BinderGroupRead[] =>
  groups.filter((group) => group.documents.length > 0 || group.key === BINDER_PERMITS_GROUP);

/** A file is on the slot — the row offers View / Replace instead of Upload. */
export const isBinderDocumentOnFile = (document: BinderDocumentRead): boolean =>
  Boolean(document.file_uuid) || document.status !== "missing";

/** Whether the row may take a file at all (state permits go through the Permits tab). */
export const canUploadBinderDocument = (document: BinderDocumentRead): boolean =>
  !NO_UPLOAD_TYPES.has(document.document_type) &&
  document.group !== BINDER_PERMITS_GROUP &&
  // Carrier documents are shared by every truck: read-only from a truck (the slots upload refuses them).
  !document.shared;

/**
 * The upload form for a row: no file and no dates. Left blank, the server
 * reads the dates from the new file; the old file's dates are never carried
 * over (they'd be saved as typed for the new one).
 */
export const binderUploadFormDefaults = (): BinderUploadFormValues => ({
  file: null,
  issue_date: "",
  expiry_date: "",
  requires_expiry: false,
});

/** The slots upload body (`POST /trucks/{uuid}/document-slots`): the row's type as the slot, dates only when typed. */
export const binderUploadFormToBody = (
  documentType: string,
  values: BinderUploadFormValues,
): DocumentUploadBody => {
  if (!(values.file instanceof Blob)) throw new Error("binder upload: no file");
  const issue = values.issue_date.trim();
  const expiry = values.expiry_date.trim();
  return {
    file: values.file,
    slot_code: documentType,
    ...(issue ? { issued_on: issue } : {}),
    ...(expiry ? { expires_on: expiry } : {}),
  };
};
