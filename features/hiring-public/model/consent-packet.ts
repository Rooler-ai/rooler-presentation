import type { PublicConsentDocument, PublicConsentPacket } from "@/shared/api/generated/models";

export type { PublicConsentDocument, PublicConsentPacket };

/*
 * `extras` / `extra` are open dicts on the wire. These read the keys the backend
 * fills (`card_extras` and the stored acceptance extra), so the UI never
 * indexes them by string.
 */

/** A note shown under the text (the Clearinghouse card's "limited queries only"). */
export const documentNote = (doc: PublicConsentDocument): string | null =>
  typeof doc.extras?.note === "string" ? doc.extras.note : null;

/** FCRA's second box — "Send me a free copy of any report…" — on the `fcra` card only. */
export const stateCopyLabel = (doc: PublicConsentDocument): string | null =>
  typeof doc.extras?.state_copy_label === "string" ? doc.extras.state_copy_label : null;

export const stateCopyRequested = (doc: PublicConsentDocument): boolean =>
  doc.extra?.state_copy_requested === true;

/** The drug and alcohol policy card links its PDF (only once the company uploaded one). */
export const hasPolicyPdf = (doc: PublicConsentDocument): boolean =>
  doc.extras?.has_policy_pdf === true;

/** A gated document can't be ticked before its text was seen to the end. */
export const isLocked = (doc: PublicConsentDocument): boolean => doc.gated && !doc.read;

/*
 * The backend's `progress` and `can_sign`, worked out from the documents instead:
 * the ticks are optimistic, so the bar and the Sign button follow them at once
 * rather than seconds later when each answer lands.
 */
export const packetProgress = (packet: PublicConsentPacket) => {
  const required = packet.documents.filter((doc) => doc.required);
  const accepted = required.filter((doc) => doc.accepted).length;
  return { accepted, required: required.length, remaining: required.length - accepted };
};

/** Every required document ticked, and at least one document at all ("Accept at least one document to sign."). */
export const canSign = (packet: PublicConsentPacket): boolean =>
  !packet.signed_at &&
  packetProgress(packet).remaining === 0 &&
  packet.documents.some((doc) => doc.accepted);

export const firstName = (fullName: string): string => fullName.trim().split(/\s+/)[0] ?? fullName;
