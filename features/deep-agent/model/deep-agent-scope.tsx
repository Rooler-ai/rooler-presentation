"use client";

/**
 * The chat's company scope — which companies the assistant reads and which
 * conversations the history lists (backend e1bffee6: for `/ai/*` the
 * `X-Company-IDs` header is a filter, not a requirement — `all`, one or several;
 * `company_uuid` became an optional lock the web app does not send). It starts
 * as the page's selection (`?company=`, ADR 0007) and the chat's pill can narrow
 * or widen it without touching the URL — choosing what the assistant looks at
 * must not narrow the whole page (the `useTargetCompanyUuid` rule). The pick
 * lives here for the session and is dropped the moment the page's selection
 * changes: the user moved the whole app, the chat follows.
 *
 * Every deep-agent query key and request takes its scope from here instead of
 * `useScopeKey()` / the interceptor: `scopeKey` is a `ScopeKey` of the chat's
 * selection (the page's own key while nothing is picked), so a different pick
 * is a different cache entry, and `requestOptions` carries the header the
 * interceptor then leaves alone. `use-deep-agent-realtime.ts` patches the
 * caches under this key too — the one place the "keys from the bus's scopeKey"
 * contract is deliberately not followed, so a live reply lands in the thread
 * on screen whatever the pill says. Outside the provider the hooks fall back to
 * the page's scope, so a surface without the pill (or a test) still works.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  sanitizeSelection,
  scopeHeader,
  scopeKey,
  selectionEquals,
  selectionKey,
  singleCompanyUuid,
  useCompanySelection,
  useKnownAccessibleCompanies,
  useOrgOptional,
  type AccessibleCompanies,
  type CompanySelection,
  type ScopeHeader,
  type ScopeKey,
} from "@/shared/tenancy";

export interface DeepAgentScope {
  /** What the assistant reads and the list shows — the pick, else the page's selection. */
  selection: CompanySelection;
  /** The page's own selection (`?company=`), for the pill to say when the chat differs. */
  pageSelection: CompanySelection;
  /** The chat was narrowed or widened by hand (differs from the page). */
  isManual: boolean;
  /** The organization's companies the person can read; `undefined` until auth-me is in. */
  companies: AccessibleCompanies | undefined;
  /** The one company the chat acts on, or `null` when it spans several. */
  singleCompanyUuid: string | null;
  /** Cache-key scope of the chat's selection (`""` outside `/[org]`, like `useScopeKey`). */
  scopeKey: ScopeKey;
  /** `{ headers }` for the generated client — the chat's header; `undefined` outside `/[org]`. */
  requestOptions: { headers: ScopeHeader } | undefined;
  /** Narrow or widen the chat; the page's own selection clears the pick. */
  setSelection: (next: CompanySelection) => void;
  /** Back to the page's selection. */
  reset: () => void;
}

const DeepAgentScopeContext = createContext<DeepAgentScope | null>(null);

const buildScope = (
  orgUuid: string | null,
  selection: CompanySelection,
  pageSelection: CompanySelection,
  companies: AccessibleCompanies | undefined,
  setSelection: DeepAgentScope["setSelection"],
  reset: DeepAgentScope["reset"],
): DeepAgentScope => ({
  selection,
  pageSelection,
  isManual: !selectionEquals(selection, pageSelection),
  companies,
  singleCompanyUuid: singleCompanyUuid(selection, companies ?? []),
  scopeKey: orgUuid ? scopeKey(orgUuid, selection) : ("" as ScopeKey),
  requestOptions: orgUuid ? { headers: scopeHeader(selection) } : undefined,
  setSelection,
  reset,
});

/** A pick, remembered with the page selection it was made under — another page selection drops it. */
interface ScopePick {
  pageKey: string;
  selection: CompanySelection;
}

export function DeepAgentScopeProvider({ children }: { children: ReactNode }) {
  const org = useOrgOptional();
  const pageSelection = useCompanySelection();
  const companies = useKnownAccessibleCompanies();
  const pageKey = selectionKey(pageSelection);
  const [pick, setPick] = useState<ScopePick | null>(null);

  // Derived first, so no frame renders the old chat scope on the new page; then
  // forgotten, so coming back to the earlier page selection does not revive it.
  const picked = pick && pick.pageKey === pageKey ? pick.selection : null;
  useEffect(() => {
    setPick((current) => (current && current.pageKey !== pageKey ? null : current));
  }, [pageKey]);
  const selection = useMemo(() => {
    const chosen = picked ?? pageSelection;
    return companies ? sanitizeSelection(chosen, companies) : chosen;
  }, [picked, pageSelection, companies]);

  const setSelection = useCallback(
    (next: CompanySelection) =>
      setPick(selectionEquals(next, pageSelection) ? null : { pageKey, selection: next }),
    [pageSelection, pageKey],
  );
  const reset = useCallback(() => setPick(null), []);

  const value = useMemo(
    () => buildScope(org?.uuid ?? null, selection, pageSelection, companies, setSelection, reset),
    [org?.uuid, selection, pageSelection, companies, setSelection, reset],
  );
  return <DeepAgentScopeContext.Provider value={value}>{children}</DeepAgentScopeContext.Provider>;
}

const noop = () => {};

/** The chat's scope; the page's selection when no provider is above (a test, a bare surface). */
export function useDeepAgentScope(): DeepAgentScope {
  const context = useContext(DeepAgentScopeContext);
  const org = useOrgOptional();
  const pageSelection = useCompanySelection();
  const companies = useKnownAccessibleCompanies();
  const fallback = useMemo(
    () => buildScope(org?.uuid ?? null, pageSelection, pageSelection, companies, noop, noop),
    [org?.uuid, pageSelection, companies],
  );
  return context ?? fallback;
}
