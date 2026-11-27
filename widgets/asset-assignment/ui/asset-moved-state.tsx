"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useMemo } from "react";

import { TRAILER_DETAIL_TAB_PARAM } from "@/features/trailers";
import { TRUCK_DETAIL_TAB_PARAM } from "@/features/trucks";
import { cn } from "@/shared/lib/cn";
import {
  isInSelection,
  useCompanySelection,
  useKnownAccessibleCompanies,
  useSetCompanySelection,
} from "@/shared/tenancy";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { NotInSelectionFallback } from "@/shared/ui/error-boundary";
import {
  IconArrowLeft,
  IconBuilding07,
  IconClockRewind,
  IconFileSearch01,
} from "@/shared/ui/icons";

import { useAssetPeriods } from "../hooks/use-asset-periods";
import { ASSET_NOUN, type AssetKind } from "../model/asset-kind";
import { selectionWithCompany } from "../model/assignment-forms";
import { capitalize } from "@/shared/lib/format";

/** The tab that lists the company periods — History on vehicles, HR (Employments) on drivers. */
const PERIODS_TAB: Record<AssetKind, { param: string; value: string }> = {
  truck: { param: TRUCK_DETAIL_TAB_PARAM, value: "history" },
  trailer: { param: TRAILER_DETAIL_TAB_PARAM, value: "history" },
  driver: { param: "tab", value: "hr" },
};

export interface AssetMovedStateProps {
  kind: AssetKind;
  assetUuid: string;
  /** The list the record came from (keeps the current `?company=`). */
  backHref: string;
  className?: string;
}

/**
 * What a truck / trailer / driver page shows when its detail answers 404
 * under the selection (ADR 0007): the asset was moved to a company that is
 * not selected, or the user cannot see where it went.
 *
 * The company periods are filtered by ACCESS, not by the selection, so they
 * still answer — and when the open period is at a company the user can reach
 * but has not selected, the page offers "Show in <company>": that company
 * joins `?company=` (a URL replace, no remount) and the detail re-keys and
 * renders. Otherwise it is the generic "not found in the selected companies"
 * state. "View history" opens the tab that lists the periods whenever there is
 * one to show (a bogus uuid has none). The copy never claims a transfer for a
 * driver — a revoked login 404s the same way.
 */
export function AssetMovedState({ kind, assetUuid, backHref, className }: AssetMovedStateProps) {
  const noun = ASSET_NOUN[kind];
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selection = useCompanySelection();
  const accessible = useKnownAccessibleCompanies();
  const setSelection = useSetCompanySelection();
  const { currentCompany, hasHistory, isLoading } = useAssetPeriods(kind, assetUuid);

  const historyHref = useMemo(() => {
    const { param, value } = PERIODS_TAB[kind];
    const params = new URLSearchParams(searchParams.toString());
    params.set(param, value);
    return `${pathname}?${params.toString()}`;
  }, [kind, pathname, searchParams]);

  // Only a company the user can reach and has NOT selected can rescue the page.
  const target =
    currentCompany &&
    accessible?.some((row) => row.uuid.toLowerCase() === currentCompany.uuid.toLowerCase()) &&
    !isInSelection(currentCompany.uuid, selection, accessible)
      ? currentCompany
      : null;

  const historyLink = hasHistory ? (
    <Button variant="outline" asChild>
      <ScopedLink href={historyHref}>
        <IconClockRewind aria-hidden="true" />
        View history
      </ScopedLink>
    </Button>
  ) : null;

  if (isLoading) return null;

  if (!target) {
    return (
      <div className={cn("flex flex-1 flex-col bg-surface", className)}>
        <NotInSelectionFallback
          title={`${capitalize(noun)} not found in the selected companies`}
          description={`This ${noun} may be at a company that isn't selected, or it was removed.`}
          backHref={backHref}
          actions={historyLink}
          className="flex-1"
        />
      </div>
    );
  }

  const targetName = currentCompany?.name || "another company";

  return (
    <div
      role="status"
      className={cn(
        "flex w-full flex-1 flex-col items-center justify-center gap-6 bg-surface px-6 py-12 text-center",
        className,
      )}
    >
      <div className="flex size-14 items-center justify-center rounded-full bg-surface-secondary text-label-secondary">
        <IconFileSearch01 className="size-7" aria-hidden="true" />
      </div>

      <div className="space-y-2">
        <h2 className="text-xl font-semibold text-label">{`This ${noun} is at ${targetName}`}</h2>
        {/* About the unit's company, not the selected one: the page knows the
            selection, not the unit's past, so it never says "no longer at". */}
        <p className="max-w-md text-sm text-label-secondary">
          {`${targetName} is not selected in the company picker above. Select it to open the ${noun}.`}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button onClick={() => setSelection(selectionWithCompany(selection, target.uuid))}>
          <IconBuilding07 aria-hidden="true" />
          {`Show in ${targetName}`}
        </Button>
        {historyLink}
        <Button variant="outline" asChild>
          <ScopedLink href={backHref}>
            <IconArrowLeft aria-hidden="true" />
            Back
          </ScopedLink>
        </Button>
      </div>
    </div>
  );
}
