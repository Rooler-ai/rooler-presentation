/**
 * Lets code with no React tree — the shared error toast answering a
 * "needs exactly one company" 422 — open the header's company picker. The
 * same no-tree pattern as `openUpgradePrompt`, minus the store: the registry
 * holds ONE callback and no selection state. Picking stays the picker's
 * `router.replace` of `?company=<one>`; the URL is the source of truth.
 */
type OpenPicker = () => void;

let openPicker: OpenPicker | null = null;

/**
 * Registered by the header picker on mount; returns the unregister for its
 * effect cleanup. A one-company organization mounts a static pill and
 * registers nothing — the 422 cannot occur there. A later registration
 * replaces an earlier one (StrictMode's double mount), and an unregister
 * only clears its own callback.
 */
export const registerCompanyPicker = (open: OpenPicker): (() => void) => {
  openPicker = open;
  return () => {
    if (openPicker === open) openPicker = null;
  };
};

/** Whether a picker is mounted — the toast shows its "Choose company" action only then. */
export const hasCompanyPicker = (): boolean => openPicker !== null;

/** Opens the registered picker; `false` when none is mounted (a global route, a one-company org). */
export const openCompanyPicker = (): boolean => {
  if (!openPicker) return false;
  openPicker();
  return true;
};
