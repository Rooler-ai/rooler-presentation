import {
  EMAIL_OWNER_TYPE,
  ESIGN_DRIVER_WAITING_STATUSES,
  esignCarrierStatusMeta,
  esignDriverStatusMeta,
  HIRING_OWNER_TYPE,
  type EsignActionKind,
  type EsignPackageStatus,
  type EsignStatusMeta,
} from "@/entities/esign";
import type { EsignBoardPackageRead, EsignDocumentRead } from "@/shared/api/generated/models";
import { formatDate, formatDateTime } from "@/shared/lib/format";

/*
 * The Packages tab's sentences and labels (mockup Signatures · Documenso,
 * docs/guides/esign/handoff.md "Board fields"). Pure: the clock is a parameter.
 */

/** `position_type` of a hiring case → how people say it; `null` (a driver's package) → nothing. */
export const POSITION_LABEL: Record<string, string> = {
  company_driver: "Company driver",
  owner_operator: "Owner-operator",
  lease_operator: "Lease operator",
};

export const positionLabel = (positionType: string | null | undefined): string | null =>
  positionType ? (POSITION_LABEL[positionType] ?? null) : null;

/** "1 document" / "7 documents". */
export const documentCountText = (count: number) =>
  `${count} ${count === 1 ? "document" : "documents"}`;

/**
 * The Driver cell's second line: "Owner-operator · 7 documents" (no position →
 * the count alone). A package sent to a bare email (BAC-512) leads with the
 * email while the first line is the signer's name — "sam@fleet.com · 2 documents".
 */
export const driverSubline = (
  row: Pick<
    EsignBoardPackageRead,
    "position_type" | "documents" | "owner_type" | "owner_label" | "sent_to_email"
  >,
) =>
  [
    row.owner_type === EMAIL_OWNER_TYPE && row.sent_to_email !== row.owner_label
      ? row.sent_to_email
      : null,
    positionLabel(row.position_type),
    documentCountText(row.documents?.length ?? 0),
  ]
    .filter(Boolean)
    .join(" · ");

/** The Signed cell: "6 of 7 signatures". */
export const signedText = ({ signed, total }: { signed: number; total: number }) =>
  `${signed} of ${total} ${total === 1 ? "signature" : "signatures"}`;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface WaitLine {
  text: string;
  /** Overdue on the driver, or your turn — drawn emphasised. */
  tone: "muted" | "overdue" | "you";
}

/**
 * The line under Last activity: "Waiting 3 days · overdue" while the driver
 * still has to sign (overdue is the server's `overdue`, not recomputed),
 * "Your turn since Oct 17, 2026" once the countersignature is next (Figma
 * 6410:112781), nothing otherwise.
 */
export function waitLine(
  row: Pick<EsignBoardPackageRead, "status" | "sent_at" | "overdue" | "your_turn_since">,
  now: Date,
): WaitLine | null {
  if (row.status === "waiting_on_you") {
    return row.your_turn_since
      ? { text: `Your turn since ${formatDate(row.your_turn_since)}`, tone: "you" }
      : { text: "Your turn", tone: "you" };
  }
  if (!ESIGN_DRIVER_WAITING_STATUSES.includes(row.status as EsignPackageStatus) || !row.sent_at) {
    return null;
  }
  const sent = new Date(row.sent_at).getTime();
  if (Number.isNaN(sent)) return null;
  const days = Math.max(0, Math.floor((now.getTime() - sent) / DAY_MS));
  const waited =
    days === 0 ? "Waiting less than a day" : `Waiting ${days} ${days === 1 ? "day" : "days"}`;
  return row.overdue
    ? { text: `${waited} · overdue`, tone: "overdue" }
    : { text: waited, tone: "muted" };
}

/**
 * "Open driver profile": a hiring case opens the candidate, a driver the
 * driver; any other owner — a package sent to a bare email among them — or no
 * `owner_uuid` has no page.
 */
export function ownerProfileHref(
  row: Pick<EsignBoardPackageRead, "owner_type" | "owner_uuid">,
): string | null {
  if (!row.owner_uuid) return null;
  if (row.owner_type === HIRING_OWNER_TYPE) return `/hr/candidates/${row.owner_uuid}`;
  if (row.owner_type === "drivers") return `/hr/drivers/${row.owner_uuid}`;
  return null;
}

/** A timeline / last-activity line: "The driver signed · Oct 18, 2026, 04:12 PM". */
export const eventLine = (event: { text?: string | null; at: string }) =>
  [event.text, formatDateTime(event.at)].filter(Boolean).join(" · ");

export interface DocumentSigners {
  /** The document's state in a sentence — the driver side's label, or the mockup's countersign line. */
  sub: string;
  chips: EsignStatusMeta[];
}

/**
 * A document's state in the expanded row: the driver chip from
 * `driver_status`, and — for a countersigned document — the carrier chip
 * from `carrier_status`. A pending countersignature reads "You next" once the
 * driver signed and "Then you" before (the mockup's wording).
 */
export function documentSigners(
  doc: Pick<EsignDocumentRead, "driver_status" | "carrier_status" | "send_on">,
): DocumentSigners {
  const driver = esignDriverStatusMeta(doc.driver_status);
  const chips: EsignStatusMeta[] = [driver];
  let sub =
    doc.driver_status === "scheduled" && doc.send_on
      ? `Sends on ${formatDate(doc.send_on)}`
      : driver.label;

  const carrier = esignCarrierStatusMeta(doc.carrier_status);
  if (carrier) {
    const driverSigned = doc.driver_status === "signed";
    if (doc.carrier_status === "pending") {
      chips.push(
        driverSigned ? { label: "You next", tone: "amber" } : { label: "Then you", tone: "gray" },
      );
      if (driverSigned) sub = "Driver signed. Waiting on your countersignature.";
    } else {
      chips.push(carrier);
      if (doc.carrier_status === "signed" && driverSigned) sub = "Signed by the driver and by you";
    }
  }
  return { sub, chips };
}

/**
 * A document line's glyph (Figma 6410:112706): `your_turn` (the driver signed,
 * the countersignature is yours — a clock, the line in orange), `signed`
 * (nothing left — a check), `scheduled` (not sent yet — info), `declined`
 * (an x), `stopped` (stopped or not needed — info, muted), `waiting` (with
 * the driver — a clock).
 */
export type DocumentGlyph =
  "your_turn" | "signed" | "scheduled" | "declined" | "stopped" | "waiting";

export function documentGlyph(
  doc: Pick<EsignDocumentRead, "driver_status" | "carrier_status">,
): DocumentGlyph {
  if (doc.driver_status === "signed") {
    return doc.carrier_status === "pending" ? "your_turn" : "signed";
  }
  if (doc.driver_status === "scheduled") return "scheduled";
  if (doc.driver_status === "declined") return "declined";
  if (doc.driver_status === "stopped" || doc.driver_status === "not_needed") return "stopped";
  return "waiting";
}

/** "Lease agreement" → "lease agreement"; a name that starts with an acronym ("W-9", "IRS …") stays. */
const lowerFirst = (name: string) =>
  /^[A-Z][a-z]/.test(name) ? `${name.charAt(0).toLowerCase()}${name.slice(1)}` : name;

/**
 * The decline card's title (Figma 6452:122522): "Declined the lease agreement
 * on Oct 18, 2026" — the document the driver declined and the package's
 * `declined_at`; without a declined document, "Declined on …".
 */
export function declineTitle(
  row: Pick<EsignBoardPackageRead, "declined_at" | "documents">,
): string {
  const doc = row.documents?.find((d) => d.driver_status === "declined");
  const on = row.declined_at ? ` on ${formatDate(row.declined_at)}` : "";
  return doc ? `Declined the ${lowerFirst(doc.name)}${on}` : `Declined${on}`;
}

/**
 * A document line of a declined package (Figma 6452:122465): no glyph; the
 * declined one says so in red ("Declined by the driver Oct 18, 2026"), the
 * rest keep their line; every chip reads "Not signed" — except a document the
 * driver signed before the decline, which keeps "Driver signed" (plus "Not
 * signed" for its countersigner, when it has one).
 */
export function declinedDocumentLine(
  doc: Pick<EsignDocumentRead, "driver_status" | "carrier_status" | "send_on">,
  declinedAt: string | null | undefined,
): { sub: string; declined: boolean; chips: EsignStatusMeta[] } {
  const declined = doc.driver_status === "declined";
  const notSigned: EsignStatusMeta = { label: "Not signed", tone: "gray" };
  const signed = doc.driver_status === "signed";
  return {
    declined,
    sub: declined
      ? `Declined by the driver${declinedAt ? ` ${formatDate(declinedAt)}` : ""}`
      : doc.driver_status === "scheduled" && doc.send_on
        ? `Sends on ${formatDate(doc.send_on)}`
        : esignDriverStatusMeta(doc.driver_status).label,
    chips:
      signed && doc.carrier_status != null
        ? [esignDriverStatusMeta(doc.driver_status), notSigned]
        : signed
          ? [esignDriverStatusMeta(doc.driver_status)]
          : [notSigned],
  };
}

/** Button labels (mockup copy). */
export const ESIGN_ACTION_LABEL: Record<EsignActionKind, string> = {
  countersign: "Countersign the lease",
  remind: "Send a reminder",
  resend_new_email: "Resend to new email",
  copy_signing_link: "Copy signing link",
  fix_and_resend: "Fix the lease and resend",
  download_signed: "Download signed copies",
  sync: "Sync from Documenso",
  void: "Void",
};

/**
 * The note beside the action buttons (mockup), for the actions on show:
 * countersign explains the lease, a driver-waiting package names its last
 * reminder, fix-and-resend says to edit in Documenso first, the download
 * mentions the certificate, a voided package says the link is dead.
 */
export function actionNote(
  row: Pick<EsignBoardPackageRead, "status" | "reminded_at">,
  kinds: readonly EsignActionKind[],
): string | null {
  if (kinds.includes("countersign")) {
    return "The lease has to be signed by both you and the equipment owner. Opens the signing page in Documenso.";
  }
  if (kinds.includes("fix_and_resend"))
    return "Edit the template or this driver’s copy in Documenso first.";
  if (kinds.includes("remind")) {
    return row.reminded_at
      ? `Last reminder ${formatDate(row.reminded_at)}.`
      : "No reminders sent yet.";
  }
  if (kinds.includes("download_signed"))
    return "Each copy includes Documenso’s signing certificate.";
  if (row.status === "voided") return "Voided. The signing link no longer works.";
  return null;
}

/**
 * "Send a reminder" went out: hiring answers its delivery lines ("sms: sent",
 * "email: queued for 8 AM"), shown as sent; the module (Documenso emails the
 * link again) answers none.
 */
export const reminderToastText = (name: string, delivery: readonly string[]) =>
  delivery.length > 0
    ? `Reminder sent to ${name} — ${delivery.join(" · ")}`
    : `Reminder sent to ${name}.`;

/** `signed.zip` name: "Sam Hale · Owner-operator package" → "sam-hale-owner-operator-package-signed.zip". */
export function signedZipName(row: Pick<EsignBoardPackageRead, "title" | "owner_label" | "uuid">) {
  const base = (row.title || row.owner_label || row.uuid)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${base || "package"}-signed.zip`;
}
