import type { PevRequestRead } from "@/shared/api/generated/models";

/** The blanket previous-employer release from before named releases (`doc_key` `previous`). */
export const BLANKET_RELEASE_DOC_KEY = "previous";

/** A signed release a PEV card can offer for download: which packet, which document. */
export interface PevSignedRelease {
  /** The consent request (packet) the document was signed in. */
  requestUuid: string;
  docKey: string;
  signedAt: string;
  /** True for the blanket `previous` release — it covers every employer, not this one by name. */
  blanket: boolean;
}

/** `release.status` (= `release_status`) values that mean the release isn't signed and in force. */
const NOT_SIGNED_STATUSES = new Set([
  "waiting_for_release",
  "needs_named_release",
  "pending",
  "withdrawn",
]);

/**
 * The signed release a PEV card offers, from the request's own reference
 * (`PevRequestRead.release` → `GET …/consents/{consent_request_uuid}/documents/{doc_key}/signed.pdf`).
 * Null without a reference, without a signing time, or while its status says
 * it isn't signed (still with the driver, or withdrawn). The backend's
 * statuses are `named | waiting_for_release | needs_named_release |
 * sent_under_earlier_release`, and null on a request that needs none (not
 * needed / cancelled) — a signed release is still offered there.
 */
export function pevSignedRelease(
  request: Pick<PevRequestRead, "release">,
): PevSignedRelease | null {
  const ref = request.release;
  if (!ref?.signed_at) return null;
  if (ref.status && NOT_SIGNED_STATUSES.has(ref.status)) return null;
  return {
    requestUuid: ref.consent_request_uuid,
    docKey: ref.doc_key,
    signedAt: ref.signed_at,
    blanket: ref.doc_key === BLANKET_RELEASE_DOC_KEY,
  };
}

const slug = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** `release-{employer}-{yyyy-mm-dd}.pdf` — "all-employers" for the blanket release. */
export const pevReleaseFilename = (employerName: string, release: PevSignedRelease): string =>
  `release-${(release.blanket ? "all-employers" : slug(employerName)) || "employer"}-${release.signedAt.slice(0, 10)}.pdf`;
