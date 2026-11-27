import type {
  HiringSignaturePackageRead,
  HiringSignatureTemplateRead,
} from "@/shared/api/generated/models";

/**
 * The "Contract and forms" step's package (docs/guides/hr/07-signatures.md):
 * the newest contract package of the case. The case list also carries the
 * first-day form once it is sent (`template_kind: "first_day"`) and the
 * orientation record sent to sign (no template), so only `package` templates
 * count. Packages come newest first; declined and voided ones stay listed.
 */
export const pickContractPackage = (
  packages: readonly HiringSignaturePackageRead[],
): HiringSignaturePackageRead | null =>
  packages.find((pkg) => !pkg.is_test && pkg.template_kind === "package") ?? null;

/** A status pill: its label and the accent colour of its text. */
export interface SignatureStatusTone {
  label: string;
  className: string;
}

/** `HiringSignaturePackageRead.status` → its pill. */
export const PACKAGE_STATUS: Record<string, SignatureStatusTone> = {
  draft: { label: "Draft", className: "text-label-tertiary" },
  sent: { label: "Sent", className: "text-primary" },
  opened: { label: "Opened", className: "text-primary" },
  partly_signed: { label: "Partly signed", className: "text-primary" },
  waiting_on_you: { label: "Waiting on you", className: "text-accent-orange" },
  completed: { label: "Completed", className: "text-accent-green" },
  declined: { label: "Declined", className: "text-accent-red" },
  voided: { label: "Voided", className: "text-label-tertiary" },
};

/** A document's `driver_status` / `carrier_status` → what its cell reads. */
export const SIGNER_STATUS: Record<string, SignatureStatusTone> = {
  pending: { label: "Not signed", className: "text-label-tertiary" },
  opened: { label: "Opened", className: "text-primary" },
  signed: { label: "Signed", className: "text-accent-green" },
  declined: { label: "Declined", className: "text-accent-red" },
  stopped: { label: "Stopped", className: "text-label-tertiary" },
  scheduled: { label: "First day", className: "text-label-tertiary" },
  not_needed: { label: "Not needed", className: "text-label-tertiary" },
};

const FALLBACK = (status: string): SignatureStatusTone => ({
  label: status.replaceAll("_", " ").replace(/^\w/, (c) => c.toUpperCase()),
  className: "text-label-tertiary",
});

export const packageStatusTone = (status: string): SignatureStatusTone =>
  PACKAGE_STATUS[status] ?? FALLBACK(status);

export const signerStatusTone = (status: string): SignatureStatusTone =>
  SIGNER_STATUS[status] ?? FALLBACK(status);

/** Statuses in which the driver still has something to sign. */
const WAITING_ON_DRIVER = new Set(["sent", "opened", "partly_signed"]);
/** Statuses a package can still be voided from (a voided package is final). */
const VOIDABLE = new Set(["draft", "sent", "opened", "partly_signed", "waiting_on_you"]);

/** What can be done to the step's package, from its status alone (permissions come on top). */
export interface PackageActions {
  /** "Send a package" — none out yet, or the last one was voided. */
  send: boolean;
  /** "Send a reminder" — once a day while the driver still has to sign (429 after). */
  remind: boolean;
  /** "Copy signing link" — the driver's Documenso URL. */
  copyLink: boolean;
  /** "Resend to new email" — the person's email changed since it was sent. */
  resendToNewEmail: boolean;
  /** "Fix and resend" — a declined package goes out again from the fixed template. */
  fixAndResend: boolean;
  /** "Countersign the lease" — the driver is done, the carrier's signature is next. */
  countersign: boolean;
  /** "Void package". */
  void: boolean;
  /** "Download signed copies" — the zip exists once every signature is in. */
  download: boolean;
}

export const packageActions = (pkg: HiringSignaturePackageRead | null): PackageActions => {
  const status = pkg?.status;
  const waitingOnDriver = status !== undefined && WAITING_ON_DRIVER.has(status);
  return {
    send: pkg === null || status === "voided",
    remind: waitingOnDriver,
    copyLink: waitingOnDriver,
    resendToNewEmail: waitingOnDriver && pkg?.old_email_flag === true,
    fixAndResend: status === "declined",
    countersign: status === "waiting_on_you",
    void: status !== undefined && VOIDABLE.has(status),
    download: status === "completed",
  };
};

/**
 * The line under the package's title: when it went out and where it stands —
 * "Sent Oct 12, 2026 · 5 of 7 signatures".
 */
export const packageSummary = (
  pkg: HiringSignaturePackageRead,
  formatDate: (value: string | null | undefined) => string,
): string => {
  const parts: string[] = [];
  if (pkg.sent_at) parts.push(`Sent ${formatDate(pkg.sent_at)}`);
  if (pkg.sent_to_email) parts.push(`to ${pkg.sent_to_email}`);
  const head = parts.join(" ");
  const signatures = `${pkg.signatures.signed} of ${pkg.signatures.total} signatures`;
  return head ? `${head} · ${signatures}` : signatures;
};

/**
 * The contract template "Send a package" will use, picked the way the backend
 * picks it (`services/signatures.choose_template`) from
 * `GET /hr/hiring/signature-templates?position_type=`: an active `package`
 * template whose positions name the case's one wins; with none, the single
 * template for any position. Null when the backend would refuse (no position,
 * no template, two for the position) — sending then surfaces its message.
 */
export const chooseContractTemplate = (
  templates: readonly HiringSignatureTemplateRead[],
  positionType: string | null | undefined,
): HiringSignatureTemplateRead | null => {
  if (!positionType) return null;
  const pool = templates.filter((t) => t.kind === "package" && t.is_active);
  const exact = pool.filter((t) => t.position_types.includes(positionType));
  if (exact.length > 0) return exact.length === 1 ? (exact[0] ?? null) : null;
  const generic = pool.filter((t) => t.position_types.length === 0);
  return generic.length === 1 ? (generic[0] ?? null) : null;
};

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;

/**
 * Whether the template's envelope needs a carrier signature (the lease), as
 * the backend decides it (`esign/services/templates.needs_carrier`): a document
 * sent now (no `send_on`) that lists `"carrier"` among its signers. A template
 * whose documents staff haven't described gets them from its envelope items,
 * the lease found by title.
 */
export const templateNeedsCarrier = (template: HiringSignatureTemplateRead): boolean => {
  const documents = template.documents.map(asRecord).filter((doc) => doc !== null);
  if (documents.length > 0) {
    return documents.some(
      (doc) => !doc.send_on && Array.isArray(doc.signers) && doc.signers.includes("carrier"),
    );
  }
  const items = asRecord(template.prefill_map)?.items;
  return (
    Array.isArray(items) &&
    items.some((item) => {
      const title = asRecord(item)?.title;
      return typeof title === "string" && title.toLowerCase().includes("lease");
    })
  );
};
