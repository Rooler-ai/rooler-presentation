/**
 * Truck binders (§38) — the values the backend sends as plain strings, typed
 * here once (`docs/guides/fleet/03-binders.md`). Every UI piece of the binder
 * (Fleet › Trucks › Binders, the truck page's Binder tab) reads its labels and
 * colours from this file so the list, the detail and the chips agree.
 */

/** A truck's binder: a shown document missing / expired / undated → gap; one expiring in 30 days → expiring. */
export type BinderStatus = "gap" | "expiring" | "complete";

/** The list's filter — the four count cards. */
export type BinderListFilter = "all" | BinderStatus;

export const BINDER_LIST_FILTERS: readonly {
  value: BinderListFilter;
  label: string;
  hint: string;
}[] = [
  { value: "all", label: "All trucks", hint: "Every power unit" },
  { value: "gap", label: "Gaps", hint: "A document is missing" },
  { value: "expiring", label: "Expiring in 30 days", hint: "Renew before it lapses" },
  { value: "complete", label: "Complete", hint: "Nothing to do" },
];

export const isBinderListFilter = (value: string | null | undefined): value is BinderListFilter =>
  BINDER_LIST_FILTERS.some((filter) => filter.value === value);

/** One document's state on one truck. missing / expired / needs_date count as a gap when shown. */
export type BinderDocumentStatus =
  "missing" | "valid" | "expiring_soon" | "expired" | "no_expiry" | "needs_date";

/** Paper too = the state expects it in the cab on paper; electronic OK = FMCSA records (49 CFR 390.32). */
export type BinderMedium = "paper_too" | "electronic_ok";

export const BINDER_MEDIUM_LABEL: Record<BinderMedium, string> = {
  paper_too: "Paper too",
  electronic_ok: "Electronic OK",
};

/** The detail's document groups, in the order the server sends them. */
export type BinderGroupKey = "truck" | "trailer" | "permits" | "carrier" | "other";

/**
 * Tone of a status — one source for the list chip, the document row's pill
 * and its status line. `bad` red, `warn` amber, `ok` green, `muted` grey.
 */
export type BinderTone = "bad" | "warn" | "ok" | "muted";

export const binderStatusTone = (status: string): BinderTone => {
  switch (status) {
    case "gap":
    case "missing":
    case "expired":
    case "needs_date":
      return "bad";
    case "expiring":
    case "expiring_soon":
      return "warn";
    case "complete":
    case "valid":
      return "ok";
    default:
      return "muted";
  }
};

/** Outline pill colours per tone (design tokens; never hex). */
export const BINDER_TONE_PILL_CLASS: Record<BinderTone, string> = {
  bad: "border-accent-red text-accent-red",
  warn: "border-accent-orange text-accent-orange",
  ok: "border-accent-green text-accent-green",
  muted: "text-label-secondary",
};

/** Text colour per tone, for a status line under a name. */
export const BINDER_TONE_TEXT_CLASS: Record<BinderTone, string> = {
  bad: "text-accent-red",
  warn: "text-accent-orange",
  ok: "text-label-tertiary",
  muted: "text-label-tertiary",
};

/** A document row's short status word — the pill beside its name (the line under it is the server's). */
export const BINDER_DOCUMENT_STATUS_LABEL: Record<BinderDocumentStatus, string> = {
  missing: "Missing",
  valid: "Current",
  expiring_soon: "Expiring",
  expired: "Expired",
  no_expiry: "No expiry",
  needs_date: "Add date",
};

export const binderDocumentStatusLabel = (status: string): string =>
  BINDER_DOCUMENT_STATUS_LABEL[status as BinderDocumentStatus] ?? status;
