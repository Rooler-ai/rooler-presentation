"use client";

import { useLayoutEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { showWarningToast } from "@/shared/ui/toast-helpers";
import {
  COMPANY_PARAM,
  isCanonicalSelectionParam,
  parseCompanySelection,
  sanitizeSelection,
  selectionIsAccessible,
  type AccessibleCompanies,
  type CompanySelection,
} from "./company-selection";
import { writeLastCompanyCookie } from "./last-company-cookie";
import { currentHash, selectionHref, selectionReplaceMode } from "./selection-href";
import { useOrg } from "./tenancy-context";

export type SelectionSyncInput = {
  /**
   * The `company` param as the URL spells it (`null` when absent). A repeated
   * param is passed joined with `&company=` so it reads as non-canonical.
   */
  readonly rawParam: string | null;
  readonly accessible: AccessibleCompanies;
  /** The parsed selection of the same URL. */
  readonly selection: CompanySelection;
};

export type SelectionSyncPlan = {
  /** The selection the URL must be replaced with; `null` when the URL is left alone. */
  readonly replaceWith: CompanySelection | null;
  /** How many selected ids the user cannot access (stale link, revoked access). */
  readonly dropped: number;
};

const idCount = (selection: CompanySelection): number =>
  selection.kind === "companies" ? selection.ids.length : 0;

/**
 * What the URL sync does with the current URL. Pure, so the decision is
 * unit-tested without rendering: a non-canonical spelling (unsorted,
 * duplicates, upper-case, `company=all`, empty, repeated) or an inaccessible
 * id means a replace with the sanitized selection; a canonical, fully
 * accessible URL is never replaced — that is what keeps the sync from racing
 * other URL writers.
 */
export const planSelectionSync = ({
  rawParam,
  accessible,
  selection,
}: SelectionSyncInput): SelectionSyncPlan => {
  const sanitized = sanitizeSelection(selection, accessible);
  const dropped = idCount(selection) - idCount(sanitized);
  const replace = dropped > 0 || !isCanonicalSelectionParam(rawParam);
  return { replaceWith: replace ? sanitized : null, dropped };
};

const droppedMessage = (dropped: number): string =>
  dropped === 1
    ? "1 company in this link is not available to you"
    : `${dropped} companies in this link are not available to you`;

/** The raw values as one URL-shaped string: `null` absent, the value, or `a&company=b` when repeated. */
const rawParamOf = (values: readonly string[]): string | null =>
  values.length === 0 ? null : values.join(`&${COMPANY_PARAM}=`);

/**
 * Keeps `?company=` canonical and accessible, and remembers it in
 * `rooler_last_company`. Mounted once inside the tenant shell, which passes
 * the accessible companies (`shared/` cannot read `useMe()`); `undefined`
 * while they load — nothing happens until they are known, and the shell's
 * auth-me gate must keep scoped children unmounted meanwhile.
 *
 * What keeps a forbidden id out of requests is not timing alone:
 * `useCompanySelection()` (keys, `useSingleCompanyId`) already returns the
 * sanitized selection once the companies are known, and this layout effect
 * rewrites the URL with `history.replaceState`, which lands synchronously —
 * after the commit's render but before its passive effects, where TanStack
 * observers start fetching — so the header `readScopeFromLocation()` builds
 * matches the key. (`router.replace` would not do: it is a transition, and
 * `window.location` changes only when the new tree commits.) Only the
 * `company` key is ever rewritten.
 */
export const useCompanySelectionSync = (accessible: AccessibleCompanies | undefined): void => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { uuid: orgUuid, slug: orgSlug } = useOrg();

  const rawParam = rawParamOf(searchParams.getAll(COMPANY_PARAM));
  const search = searchParams.toString();
  const warned = useRef(false);

  useLayoutEffect(() => {
    if (!accessible || !orgSlug) return;
    const selection = parseCompanySelection(search);
    const { replaceWith, dropped } = planSelectionSync({ rawParam, accessible, selection });

    if (replaceWith) {
      const href = selectionHref(orgSlug, pathname, search, replaceWith, currentHash());
      if (selectionReplaceMode(pathname, href) === "history") {
        // `null` state: Next's patched `replaceState` copies its own history
        // state in and syncs the router.
        window.history.replaceState(null, "", href);
      } else {
        // A path change (legacy uuid segment under the slug) is a transition;
        // `app/[org]/layout.tsx` redirects such a URL on the server first, so
        // this branch is the fallback, not the path a request can race.
        router.replace(href, { scroll: false });
      }
    }
    // Once per mount: the replace removes the ids, so the next run has nothing
    // to warn about; the flag guards the re-run between replace and re-render.
    if (dropped > 0 && !warned.current) {
      warned.current = true;
      showWarningToast(droppedMessage(dropped));
    }
    if (selectionIsAccessible(selection, accessible)) {
      writeLastCompanyCookie(orgUuid, selection);
    }
  }, [rawParam, accessible, search, pathname, orgUuid, orgSlug, router]);
};
