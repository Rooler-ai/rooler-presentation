"use client";

import { useEffect, useState, type ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import {
  ALL_COMPANIES,
  replaceCompanySelection,
  useCompanySelection,
  type CompanySelection,
} from "@/shared/tenancy";
import { Button } from "@/shared/ui/components/button";
import { IconArrowLeft, IconBuilding07, IconFileSearch01 } from "@/shared/ui/icons";
import { ScopedLink } from "@/shared/ui/scoped-link";
import { useScopedRouter } from "@/shared/ui/use-scoped-router";

export interface NotInSelectionFallbackProps {
  title?: string;
  description?: string;
  /**
   * The failing query's `refetch`, called once the hooks see the widened
   * selection — never in the click itself (see the component). A key that
   * carries `useScopeKey()` (every selection-dependent key since M3) re-keys
   * and refetches on its own and does not need it; a fetch the selection does
   * not re-key (an allow-listed scope-less key, an imperative load) stays on
   * its 404 without this call.
   */
  onRetry?: () => void;
  /** App-relative path of the list the record came from; without it "Back" is history back. */
  backHref?: string;
  /** Extra buttons between "Show all companies" and "Back" (e.g. a "View history" link). */
  actions?: ReactNode;
  className?: string;
}

/**
 * Is the deferred retry due? Only once the hooks report the selection the
 * fallback widened to: until then the consumer's `refetch` still belongs to
 * the observer under the OLD scope key, and a request sent now would carry
 * `X-Company-IDs: all` (the URL changed synchronously) yet land under the
 * `<org>|a` key — a record of another company cached as company a's.
 */
export const retryIsDue = (pending: boolean, selection: CompanySelection): boolean =>
  pending && selection.kind === "all";

/**
 * What a detail page shows for a 404 under a company selection (doc 14
 * §1.6): a row whose company is not selected is a 404, never a 403, so "not
 * found" has two meanings and the first remedy is to widen the selection.
 * "Show all companies" drops `?company=` via `replaceCompanySelection` —
 * `history.replaceState`, so the page is not remounted and Next syncs
 * `useSearchParams` from it in a transition. `onRetry` waits for that
 * transition (`retryIsDue`): called in the click it would fetch through the
 * old observer and poison the old scope key. A scope-keyed consumer re-keys
 * before the flag resolves and unmounts this fallback, so the retry simply
 * never fires there. Hidden when the selection is already all companies: the
 * record is then gone or moved. Same geometry as `SegmentErrorFallback`.
 */
export function NotInSelectionFallback({
  title = "Not found in the selected companies",
  description = "This record may belong to a company that isn't selected, or it was deleted or moved.",
  onRetry,
  backHref,
  actions,
  className,
}: NotInSelectionFallbackProps) {
  const selection = useCompanySelection();
  const router = useScopedRouter();
  const canWiden = selection.kind === "companies";
  const [retryPending, setRetryPending] = useState(false);

  const showAll = () => {
    if (replaceCompanySelection(ALL_COMPANIES)) setRetryPending(true);
    // Nothing replaced (the URL already reads all): no scope change to wait for.
    else onRetry?.();
  };

  useEffect(() => {
    if (!retryIsDue(retryPending, selection)) return;
    setRetryPending(false);
    onRetry?.();
  }, [retryPending, selection, onRetry]);

  return (
    <div
      role="status"
      className={cn(
        "flex w-full flex-col items-center justify-center gap-6 bg-surface px-6 py-12 text-center",
        className,
      )}
    >
      <div className="flex size-14 items-center justify-center rounded-full bg-surface-secondary text-label-secondary">
        <IconFileSearch01 className="size-7" aria-hidden="true" />
      </div>

      <div className="space-y-2">
        <h2 className="text-xl font-semibold text-label">{title}</h2>
        <p className="max-w-md text-sm text-label-secondary">
          {canWiden ? description : "This record was deleted or moved."}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        {canWiden ? (
          <Button onClick={showAll}>
            <IconBuilding07 aria-hidden="true" />
            Show all companies
          </Button>
        ) : null}
        {actions}
        {backHref ? (
          <Button variant="outline" asChild>
            <ScopedLink href={backHref}>
              <IconArrowLeft aria-hidden="true" />
              Back
            </ScopedLink>
          </Button>
        ) : (
          <Button variant="outline" onClick={() => router.back()}>
            <IconArrowLeft aria-hidden="true" />
            Back
          </Button>
        )}
      </div>
    </div>
  );
}
