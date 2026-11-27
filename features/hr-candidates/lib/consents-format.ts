import type {
  ChannelOutcome,
  ConsentPacketRead,
  ConsentRequestRead,
  ConsentSendRequestViaItem,
} from "@/shared/api/generated/models";
import { formatDate, formatDateTime } from "@/shared/lib/format";

/** The Consents body's two channel chips; the API calls Text `sms`. */
export interface ConsentChannels {
  text: boolean;
  email: boolean;
}

/**
 * The packet the body describes: the newest full packet still in play (the
 * list is newest first). A partial resend ("Send PSP consent form") and a
 * packet a later send revoked don't speak for the case; with nothing else
 * the newest packet of any kind does.
 */
export const currentConsentRequest = (
  packet: ConsentPacketRead | undefined,
): ConsentRequestRead | null => {
  if (!packet) return null;
  return (
    packet.requests.find((request) => !request.partial && request.status !== "revoked") ??
    packet.requests[0] ??
    null
  );
};

/**
 * Every required consent signed and in force (docs/guides/hr/03-consents.md):
 * a send or a fresh link then answers 409 "Every one of these documents is
 * already signed", so neither is offered.
 */
export const isConsentPacketComplete = (packet: ConsentPacketRead | undefined): boolean =>
  Boolean(packet?.signed) && packet?.missing_required.length === 0;

/**
 * The packet whose signed copy "Download signed copy" fetches: the current one
 * once it is signed, else the newest signed packet. Before any signing the
 * download answers 409, so there is none.
 */
export const signedConsentRequest = (
  packet: ConsentPacketRead | undefined,
): ConsentRequestRead | null => {
  const current = currentConsentRequest(packet);
  if (current?.signed_at) return current;
  return packet?.requests.find((request) => request.signed_at) ?? null;
};

/** The saved file's name: `signed-consents-2026-10-14.pdf`, by the signing date. */
export const signedConsentFilename = (request: ConsentRequestRead): string =>
  `signed-consents-${(request.signed_at ?? "").slice(0, 10) || request.uuid}.pdf`;

/** The chips a resend starts from: the channels the packet went out on, else Text (Figma 5388:97095). */
export const defaultConsentChannels = (request: ConsentRequestRead | null): ConsentChannels =>
  request && request.sent_via.length > 0
    ? { text: request.sent_via.includes("sms"), email: request.sent_via.includes("email") }
    : { text: true, email: false };

/** Chips → the send's `via`, in the chips' order. */
export const consentChannelsToVia = (channels: ConsentChannels): ConsentSendRequestViaItem[] => [
  ...(channels.text ? (["sms"] as const) : []),
  ...(channels.email ? (["email"] as const) : []),
];

/**
 * The required documents not yet in force, by title. `missing_required` holds
 * doc keys; any packet that carried the document has its title, else the key
 * stands in.
 */
export const missingConsentTitles = (packet: ConsentPacketRead): string[] => {
  const titles = new Map<string, string>();
  for (const request of packet.requests) {
    for (const doc of request.documents) {
      if (!titles.has(doc.doc_key)) titles.set(doc.doc_key, doc.title);
    }
  }
  return packet.missing_required.map((key) => titles.get(key) ?? key);
};

/**
 * One line on where the packet stands: "Signed Oct 14, 2026" once every
 * required consent is in force; otherwise its progress, when it was opened and
 * the packet's own end state (expired / revoked). The row's subtitle already
 * says when it was sent.
 */
export const describeConsentState = (
  packet: ConsentPacketRead,
  request: ConsentRequestRead | null,
): string => {
  if (packet.signed) {
    return request?.signed_at
      ? `Signed ${formatDate(request.signed_at)} · every required consent in force`
      : "Every required consent signed";
  }
  if (!request) return "Not sent yet";

  const accepted = request.progress.accepted ?? 0;
  const required = request.progress.required ?? 0;
  const parts = [`${accepted} of ${required} accepted`];
  if (request.status === "expired") parts.push("Link expired");
  else if (request.status === "revoked")
    parts.push(`Link replaced ${formatDate(request.revoked_at)}`);
  else if (request.signed_at) parts.push(`Signed ${formatDate(request.signed_at)}`);
  else if (request.opened_at) parts.push(`Opened ${formatDate(request.opened_at)}`);
  else parts.push("Not opened yet");
  return parts.join(" · ");
};

const CHANNEL_LABELS: Record<string, string> = { sms: "Text", email: "Email" };

/** `_skip_reason` in the backend's messaging service; anything else is shown humanized. */
const REASON_LABELS: Record<string, string> = {
  no_phone: "no phone number on file",
  no_email: "no email on file",
  sms_opt_out: "the driver opted out of texts",
  email_bounced: "the email bounced before",
};

const humanize = (value: string) => value.replaceAll("_", " ").toLowerCase();

/**
 * One channel of a send, as the recruiter reads it: "Text sent",
 * "Email queued for Oct 22, 2026, 08:00 AM" (quiet hours), "Text skipped — no
 * phone number on file". A skipped channel is not an error.
 */
export const formatConsentChannelOutcome = (outcome: ChannelOutcome): string => {
  const channel = CHANNEL_LABELS[outcome.channel] ?? humanize(outcome.channel);
  const reason = outcome.reason
    ? (REASON_LABELS[outcome.reason] ?? humanize(outcome.reason))
    : null;

  switch (outcome.status) {
    case "sent":
      return `${channel} sent`;
    case "queued":
      return outcome.scheduled_for
        ? `${channel} queued for ${formatDateTime(outcome.scheduled_for)}`
        : `${channel} queued`;
    case "skipped":
      return reason ? `${channel} skipped — ${reason}` : `${channel} skipped`;
    case "failed":
      return reason ? `${channel} failed — ${reason}` : `${channel} failed`;
    default:
      return `${channel} ${humanize(outcome.status)}`;
  }
};
