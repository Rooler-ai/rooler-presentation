import type { DisputesState } from "../hooks/use-disputes-queries";

/**
 * The board's tabs, in order (Figma 6255:101558): the list's states — the
 * backend's `state=all|open|decided` — and "Not disputed" (the candidates).
 */
type DisputesView = DisputesState | "not_disputed";

export const DISPUTES_VIEWS: readonly DisputesView[] = ["all", "open", "decided", "not_disputed"];

export const DISPUTES_VIEW_LABELS: Record<DisputesView, string> = {
  all: "All",
  open: "Open",
  decided: "Decided",
  not_disputed: "Not disputed",
};

/** The `?tab=` the board reads; "All", the default, stays off the URL. */
export const DISPUTES_VIEW_PARAM = "tab";
export const DISPUTES_DEFAULT_VIEW: DisputesView = "all";

const isDisputesView = (value: string | null): value is DisputesView =>
  value !== null && (DISPUTES_VIEWS as readonly string[]).includes(value);

/**
 * `?tab=` → the view; `?state=` (the list API's own name) stays an alias, so
 * an older link or a backend action `url` built from it still lands on the
 * right tab. Anything else is "All".
 */
export const disputesViewFromParams = (tab: string | null, state: string | null): DisputesView =>
  isDisputesView(tab) ? tab : isDisputesView(state) ? state : DISPUTES_DEFAULT_VIEW;
