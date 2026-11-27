import { capitalize } from "@/shared/lib/format";

/**
 * Labels and tones for every e-sign status the API sends
 * (docs/guides/esign/handoff.md "Statuses"). The generated models type them
 * as `string`, so each map has a getter that falls back to a gray pill with
 * the raw value humanised. Copy is the Signatures mockup's where it has one.
 *
 * Context-dependent wording ("You next" vs "Then you" on a lease the driver
 * hasn't signed yet) belongs to the screen, not here.
 */

/** A pill colour. Paint it with {@link ESIGN_TONE_CLASS} — never a hex. */
export type EsignTone = "blue" | "violet" | "amber" | "green" | "red" | "gray";

export interface EsignStatusMeta {
  label: string;
  tone: EsignTone;
}

/** Background + text classes of a tinted pill, per tone (design tokens only). */
export const ESIGN_TONE_CLASS: Record<EsignTone, string> = {
  blue: "bg-accent-blue/10 text-accent-blue",
  violet: "bg-accent-violet/10 text-accent-violet",
  amber: "bg-accent-orange/10 text-accent-orange",
  green: "bg-accent-green/10 text-accent-green",
  red: "bg-accent-red/10 text-accent-red",
  gray: "bg-surface-secondary text-label-secondary",
};

/** The label colour per tone, for the outline badge (`OutlineStatusBadge`, Figma 6410:112777). */
export const ESIGN_TONE_TEXT_CLASS: Record<EsignTone, string> = {
  blue: "text-accent-blue",
  violet: "text-accent-violet",
  amber: "text-accent-orange",
  green: "text-accent-green",
  red: "text-accent-red",
  gray: "text-label-secondary",
};

export type EsignPackageStatus =
  | "draft"
  | "sent"
  | "opened"
  | "partly_signed"
  | "waiting_on_you"
  | "completed"
  | "declined"
  | "voided";

/** Package `status`. */
export const ESIGN_PACKAGE_STATUS: Record<EsignPackageStatus, EsignStatusMeta> = {
  draft: { label: "Draft", tone: "gray" },
  sent: { label: "Sent", tone: "blue" },
  opened: { label: "Opened", tone: "blue" },
  partly_signed: { label: "Partly signed", tone: "violet" },
  waiting_on_you: { label: "Waiting on you", tone: "amber" },
  completed: { label: "Completed", tone: "green" },
  declined: { label: "Declined", tone: "red" },
  voided: { label: "Voided", tone: "gray" },
};

/** Still waiting on the driver — the mockup's "Waiting on driver" group. */
export const ESIGN_DRIVER_WAITING_STATUSES: readonly EsignPackageStatus[] = [
  "sent",
  "opened",
  "partly_signed",
];

/** Open = can still be signed, reminded or voided. */
export const ESIGN_OPEN_STATUSES: readonly EsignPackageStatus[] = [
  ...ESIGN_DRIVER_WAITING_STATUSES,
  "waiting_on_you",
];

/** Final: nothing moves a package out of these. */
export const ESIGN_FINAL_STATUSES: readonly EsignPackageStatus[] = [
  "completed",
  "declined",
  "voided",
];

export type EsignDocumentStatus =
  | "driver"
  | "driver_opened"
  | "you"
  | "completed"
  | "declined"
  | "stopped"
  | "scheduled"
  | "voided";

/** Document flat `status` (Documents tab). */
export const ESIGN_DOCUMENT_STATUS: Record<EsignDocumentStatus, EsignStatusMeta> = {
  driver: { label: "Driver", tone: "blue" },
  driver_opened: { label: "Driver · opened", tone: "blue" },
  you: { label: "You", tone: "amber" },
  completed: { label: "Completed", tone: "green" },
  declined: { label: "Declined", tone: "red" },
  stopped: { label: "Stopped", tone: "gray" },
  scheduled: { label: "Scheduled", tone: "gray" },
  voided: { label: "Voided", tone: "gray" },
};

export type EsignDriverStatus =
  "pending" | "opened" | "signed" | "declined" | "stopped" | "scheduled" | "not_needed";

/** Document `driver_status`. */
export const ESIGN_DRIVER_STATUS: Record<EsignDriverStatus, EsignStatusMeta> = {
  pending: { label: "Not opened yet", tone: "blue" },
  opened: { label: "Opened, not signed yet", tone: "blue" },
  signed: { label: "Driver signed", tone: "green" },
  declined: { label: "Declined", tone: "red" },
  stopped: { label: "Stopped", tone: "gray" },
  scheduled: { label: "Scheduled", tone: "gray" },
  not_needed: { label: "Not needed", tone: "gray" },
};

export type EsignCarrierStatus = "pending" | "signed" | "declined" | "stopped";

/** Document `carrier_status` — `null` when the document needs no countersignature. */
export const ESIGN_CARRIER_STATUS: Record<EsignCarrierStatus, EsignStatusMeta> = {
  pending: { label: "Not countersigned", tone: "gray" },
  signed: { label: "You signed", tone: "green" },
  declined: { label: "Declined", tone: "red" },
  stopped: { label: "Stopped", tone: "gray" },
};

export type EsignRecipientStatus = "pending" | "sent" | "opened" | "signed" | "rejected";

/** Recipient `status` (only moves forward). */
export const ESIGN_RECIPIENT_STATUS: Record<EsignRecipientStatus, EsignStatusMeta> = {
  pending: { label: "Pending", tone: "gray" },
  sent: { label: "Sent", tone: "blue" },
  opened: { label: "Opened", tone: "blue" },
  signed: { label: "Signed", tone: "green" },
  rejected: { label: "Declined", tone: "red" },
};

export type EsignWaitingOn = "you" | "driver" | "nobody";

/** Document row `waiting_on`. */
export const ESIGN_WAITING_ON: Record<EsignWaitingOn, EsignStatusMeta> = {
  you: { label: "Waiting on you", tone: "amber" },
  driver: { label: "Waiting on driver", tone: "blue" },
  nobody: { label: "Nobody", tone: "gray" },
};

const humanise = (value: string) => {
  const text = value.replace(/_/g, " ").trim();
  return text ? capitalize(text) : "—";
};

const lookup = <K extends string>(
  map: Record<K, EsignStatusMeta>,
  value: string | null | undefined,
): EsignStatusMeta =>
  value != null && Object.hasOwn(map, value)
    ? map[value as K]
    : { label: humanise(value ?? ""), tone: "gray" };

export const esignPackageStatusMeta = (status: string | null | undefined) =>
  lookup(ESIGN_PACKAGE_STATUS, status);
export const esignDocumentStatusMeta = (status: string | null | undefined) =>
  lookup(ESIGN_DOCUMENT_STATUS, status);
export const esignDriverStatusMeta = (status: string | null | undefined) =>
  lookup(ESIGN_DRIVER_STATUS, status);
/** `null` for a document the carrier doesn't countersign. */
export const esignCarrierStatusMeta = (status: string | null | undefined) =>
  status == null ? null : lookup(ESIGN_CARRIER_STATUS, status);
export const esignRecipientStatusMeta = (status: string | null | undefined) =>
  lookup(ESIGN_RECIPIENT_STATUS, status);
export const esignWaitingOnMeta = (waitingOn: string | null | undefined) =>
  lookup(ESIGN_WAITING_ON, waitingOn);
