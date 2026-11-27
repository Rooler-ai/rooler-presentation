/**
 * A document's place in the company's accounting system (QuickBooks): the
 * `accounting_sync` block on a bill, a driver settlement, an employee pay
 * statement, an AR invoice, a payment, a fuel purchase, a toll and a work order
 * — on its own read and on its list row — and what a sync answered. Words only
 * — no React, no requests.
 *
 * The backend reconciles rather than pushes: one call makes the books match the
 * document as it is now. So the same button books a posted bill, books it
 * again when it changed, and takes a recalled one back out — the answer says
 * which of those happened (`result`), and the block on the document says where
 * it stands (`status`).
 */
import {
  SyncDocumentRefKind,
  type AccountingSyncResult,
  type AccountingSyncState,
  type AccountingSyncSummary,
} from "@/shared/api/generated/models";
import { formatServerDateTime, titleCase } from "@/shared/lib/format";

export type { AccountingSyncResult, AccountingSyncState, AccountingSyncSummary };

/** The documents the accounting system keeps. */
export type AccountingSyncDocument =
  | "bill"
  | "settlement"
  | "employee_statement"
  | "invoice"
  | "payment"
  | "fuel"
  | "toll"
  | "work_order";

/** What the backend calls each of them — the `kind` of a document in a multi-document sync. */
export const ACCOUNTING_SYNC_KIND: Record<AccountingSyncDocument, SyncDocumentRefKind> = {
  bill: SyncDocumentRefKind.bill,
  settlement: SyncDocumentRefKind.driver_payroll_line,
  employee_statement: SyncDocumentRefKind.employee_pay_statement,
  invoice: SyncDocumentRefKind.ar_invoice,
  payment: SyncDocumentRefKind.ar_load_payment,
  fuel: SyncDocumentRefKind.fuel_transaction,
  toll: SyncDocumentRefKind.toll_transaction,
  work_order: SyncDocumentRefKind.work_order,
};

const DOCUMENT_NAME: Record<AccountingSyncDocument, string> = {
  bill: "Bill",
  settlement: "Settlement",
  employee_statement: "Statement",
  invoice: "Invoice",
  payment: "Payment",
  fuel: "Fuel purchase",
  toll: "Toll",
  work_order: "Work order",
};

/** "Bill", "Fuel purchase" — what a document of each kind is called. */
export const accountingSyncDocumentName = (document: AccountingSyncDocument): string =>
  DOCUMENT_NAME[document];

/** When a document of each kind belongs in the books — the `not_in_books` answer explains itself with it. */
export const BOOKED_WHEN: Record<AccountingSyncDocument, string> = {
  bill: "a bill is booked once it is posted",
  settlement: "a settlement is booked once it is settled",
  employee_statement: "a statement is booked once it is settled",
  invoice: "an invoice is booked once it is billed",
  payment: "a payment is booked once it is recorded on a billed invoice",
  fuel: "a fuel purchase is booked once it belongs to a company",
  toll: "a toll is booked once it belongs to a company",
  work_order: "a work order is booked once it is completed and paid",
};

/**
 * What people call the accounting system. QuickBooks Online and its sandbox are
 * one product under two catalog keys; another provider reads as its own key.
 * Without a key — a document that was never synced — it is QuickBooks, the only
 * accounting integration there is.
 */
export const accountingSystemName = (providerKey?: string | null): string => {
  const key = providerKey?.trim().toLowerCase() ?? "";
  if (key === "" || key.startsWith("quickbooks")) return "QuickBooks";
  return titleCase(key.replace(/-/g, "_"));
};

export type AccountingSyncTone = "success" | "danger" | "progress" | "muted";

export interface AccountingSyncStatusView {
  /** One word for the pill: "Synced". */
  label: string;
  tone: AccountingSyncTone;
  /** The sentence behind it: where and since when, or why not. */
  detail: string;
}

const at = (value: string | null | undefined): string | null => {
  const formatted = formatServerDateTime(value);
  return formatted === "—" ? null : formatted;
};

/** Sentences in a row — the backend's own text may come without its full stop. */
const sentence = (...parts: (string | null | undefined)[]): string =>
  parts
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .map((part) => (/[.!?…]$/.test(part) ? part : `${part}.`))
    .join(" ");

/** The block on a document, as a status to show. An unknown status reads as itself. */
export const accountingSyncStatusView = (sync: AccountingSyncState): AccountingSyncStatusView => {
  const system = accountingSystemName(sync.provider_key);
  const lastTried = at(sync.last_attempt_at);
  const error = sync.last_error?.trim() || null;

  switch (sync.status) {
    case "synced": {
      const since = at(sync.synced_at);
      return {
        label: "Synced",
        tone: "success",
        detail: sentence(
          sync.external_id ? `In ${system} as #${sync.external_id}.` : `In ${system}.`,
          since ? `Synced ${since}.` : null,
        ),
      };
    }
    case "failed":
      return {
        label: "Failed",
        tone: "danger",
        detail: sentence(
          error ?? `The last sync to ${system} did not go through.`,
          lastTried ? `Last tried ${lastTried}.` : null,
        ),
      };
    case "skipped":
      return {
        label: "Skipped",
        tone: "muted",
        detail: error ?? `Left out by the ${system} integration's settings.`,
      };
    case "removed":
      return {
        label: "Removed",
        tone: "muted",
        detail: sentence(
          `Taken back out of ${system}.`,
          lastTried ? `Removed ${lastTried}.` : null,
        ),
      };
    case "pending":
      return { label: "Syncing…", tone: "progress", detail: `On its way to ${system}.` };
    default:
      return {
        label: titleCase(sync.status),
        tone: "muted",
        detail: error ?? `${system}: ${sync.status}.`,
      };
  }
};

export interface AccountingSyncFailure {
  /** "QuickBooks sync failed." — with a subject, "QuickBooks sync failed for the payment of $500.00." */
  title: string;
  /** The provider's own error, then when it was last tried; `null` when the record has neither. */
  detail: string | null;
}

/**
 * A failed sync, spelled out for the page — a pill that says "Failed" does not
 * say why, and in automatic mode nobody pressed a button to be told in a toast.
 * `subject` names the document where a page shows several ("the payment of
 * $500.00"). `null` unless the record is `failed`.
 */
export const accountingSyncFailure = (
  sync: AccountingSyncState | null | undefined,
  subject?: string,
): AccountingSyncFailure | null => {
  if (sync?.status !== "failed") return null;
  const system = accountingSystemName(sync.provider_key);
  const lastTried = at(sync.last_attempt_at);
  return {
    title: subject ? `${system} sync failed for ${subject}.` : `${system} sync failed.`,
    detail: sentence(sync.last_error, lastTried ? `Last tried ${lastTried}.` : null) || null,
  };
};

/**
 * The document is in the accounting system right now, whatever its last sync
 * did: a record keeps the system's own id from the moment it is booked until
 * it is taken back out.
 */
export const isInAccountingBooks = (sync: AccountingSyncState | null | undefined): boolean =>
  Boolean(sync?.external_id?.trim());

/** A sync is in flight — the document's read is worth asking again shortly. */
export const isAccountingSyncPending = (sync: AccountingSyncState | null | undefined): boolean =>
  sync?.status === "pending";

export interface AccountingSyncOutcome {
  /** How it reads: it went through, there was nothing to do, it needs a look, it did not happen. */
  tone: "success" | "info" | "warning" | "error";
  message: string;
}

/**
 * What pressing Sync did, as the sentence the user reads. `skipped`, `invalid`
 * and `rejected` carry the backend's own explanation in `detail` — shown as it
 * is; the fallbacks are for an answer that came without one.
 */
export const accountingSyncOutcome = (
  answer: AccountingSyncResult,
  document: AccountingSyncDocument,
): AccountingSyncOutcome => {
  const system = accountingSystemName(answer.sync?.provider_key);
  const name = DOCUMENT_NAME[document];
  const detail = answer.detail?.trim() || null;

  switch (answer.result) {
    case "synced":
      return { tone: "success", message: `${name} synced to ${system}.` };
    case "already_synced":
      return { tone: "info", message: `${name} is already in ${system} — nothing changed.` };
    case "removed":
      return { tone: "success", message: `${name} removed from ${system}.` };
    case "not_in_books":
      return { tone: "info", message: `Nothing to sync — ${BOOKED_WHEN[document]}.` };
    case "skipped":
      return {
        tone: "warning",
        message: detail ?? `Not synced — the ${system} integration's settings leave it out.`,
      };
    case "invalid":
      return {
        tone: "error",
        message:
          detail ?? `${name} can't be booked in ${system} yet. Check the integration's settings.`,
      };
    case "rejected":
      return {
        tone: "error",
        message: detail ?? `${system} did not accept the ${name.toLowerCase()}.`,
      };
    case "not_connected":
      return {
        tone: "warning",
        message: detail ?? `${system} is not connected for this company.`,
      };
    // Several accounting platforms serve the company and none was named.
    case "connection_required":
      return {
        tone: "warning",
        message: detail ?? "Choose which accounting platform to sync this with.",
      };
    // A multi-document sync's word for the single route's 502.
    case "unavailable":
      return {
        tone: "error",
        message: detail ?? `Could not reach ${system}. Try again in a moment.`,
      };
    // This one document broke on the backend; the rest of the sync went on.
    case "error":
      return { tone: "error", message: detail ?? `${name} could not be synced.` };
    default:
      return { tone: "info", message: detail ?? `${system} answered: ${answer.result}.` };
  }
};

/** What is known, at render time, about a document and its company's accounting system. */
export interface AccountingSyncOfferFacts {
  /** The document already carries a sync record. */
  hasRecord: boolean;
  /** The document — and so its company — has loaded. */
  documentLoaded: boolean;
  /**
   * What the sync targets say of the company: it has an accounting connection,
   * it has none, the read is still on its way — or `unknown`, when it failed.
   */
  connection: "connected" | "none" | "loading" | "unknown";
}

/**
 * Should the document offer the Sync button?
 *
 * A document that already has a record is offered, whoever looks — its sync
 * may need a retry or a removal. Otherwise the sync targets are the truth
 * (everyone who may sync can read them): offered when the company has a
 * connection, and nothing while that is not known — a button must not blink in
 * and out.
 */
export const isAccountingSyncOffered = ({
  hasRecord,
  documentLoaded,
  connection,
}: AccountingSyncOfferFacts): boolean =>
  hasRecord || (documentLoaded && connection === "connected");

/** A batch row's roll-up, as the cell reads it. `null` for a batch with no documents. */
export interface AccountingSyncSummaryView {
  /** "3 of 5" — how many of the documents inside are in the books. */
  label: string;
  tone: AccountingSyncTone;
  /** The sentence behind it, failures included. */
  detail: string;
}

/**
 * `accounting_sync_summary` of a bills batch, a payroll run or an AR batch —
 * batches are never synced themselves, the roll-up counts their documents.
 */
export const accountingSyncSummaryView = (
  summary: AccountingSyncSummary | null | undefined,
  systemName = accountingSystemName(),
): AccountingSyncSummaryView | null => {
  const total = summary?.total ?? 0;
  if (!summary || total <= 0) return null;
  const synced = summary.synced ?? 0;
  const failed = summary.failed ?? 0;
  return {
    label: `${synced} of ${total}`,
    tone: failed > 0 ? "danger" : synced >= total ? "success" : "muted",
    detail: sentence(
      synced >= total
        ? `All ${total} documents are in ${systemName}.`
        : `${synced} of ${total} documents are in ${systemName}.`,
      failed > 0 ? `${failed} failed.` : null,
    ),
  };
};
