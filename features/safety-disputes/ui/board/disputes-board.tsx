"use client";

import { useSearchParams } from "next/navigation";

import { useUrlParam } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { PillTabs } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconPlus } from "@/shared/ui/icons";

import {
  DISPUTES_DEFAULT_VIEW,
  DISPUTES_VIEWS,
  DISPUTES_VIEW_LABELS,
  DISPUTES_VIEW_PARAM,
  disputesViewFromParams,
} from "../../model/dispute-states";
import { DisputesRail } from "./disputes-rail";
import { DisputesSummaryCards } from "./disputes-summary-cards";
import { DisputesTable } from "./disputes-table";
import { NewDisputeDialog } from "./new-dispute-dialog";
import { NotDisputedList } from "./not-disputed-list";

const VIEW_OPTIONS = DISPUTES_VIEWS.map((value) => ({ value, label: DISPUTES_VIEW_LABELS[value] }));

/**
 * The Disputes page header's action, right of the title: "New dispute"
 * (`dataqs:write`), which opens the board's New dispute modal.
 */
export function DisputesHeaderActions({ onOpenNew }: { onOpenNew: () => void }) {
  const canWrite = useCan(PERMISSIONS.DATAQS_WRITE);
  if (!canWrite) return null;
  return (
    <Button
      type="button"
      className="h-9 gap-1.5 rounded-xl px-3 shadow-none"
      aria-haspopup="dialog"
      onClick={onOpenNew}
    >
      <IconPlus className="size-4" aria-hidden />
      New dispute
    </Button>
  );
}

/**
 * Safety › Disputes (Figma 6255:101558; plan docs/tasks/disputes-redesign.md),
 * under the page's title header: white panels 4px apart on the secondary
 * background, as the Crashes board — on the left the five summary cards and
 * the table panel, whose tabs (`?tab=`) switch the grid's state (All, the
 * default, / Open / Decided) and "Not disputed"; the 412px explainer rail on
 * the right (under the rest below xl). New dispute is a modal over it all
 * (`?new=`).
 */
export function DisputesBoard({
  newOpen,
  newRecordKey,
  onNewOpenChange,
  onOpenNew,
}: {
  newOpen: boolean;
  /** The record New dispute opens on (a "Not disputed" row's arrow), else none. */
  newRecordKey: string | null;
  onNewOpenChange: (open: boolean) => void;
  onOpenNew: (recordKey: string | null) => void;
}) {
  const canWrite = useCan(PERMISSIONS.DATAQS_WRITE);
  const searchParams = useSearchParams();
  const [tabParam, setTabParam] = useUrlParam(DISPUTES_VIEW_PARAM, { method: "replace" });
  const stateAlias = searchParams.get("state");
  const view = disputesViewFromParams(tabParam, stateAlias);
  const tabs = (
    <PillTabs
      ariaLabel="Disputes view"
      items={VIEW_OPTIONS}
      value={view}
      // The frame's 100px tabs; a phone lets them hug their labels to fit.
      itemClassName="sm:min-w-[100px]"
      // "All" stays off the URL — unless a `?state=` alias would win over the
      // cleared `?tab=`, then it is spelled out.
      onChange={(next) =>
        setTabParam(next === DISPUTES_DEFAULT_VIEW && stateAlias === null ? null : next)
      }
    />
  );
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary pt-1 xl:flex-row">
      {/* Beside the rail (xl) the column is held to the page height, so a long
          list scrolls inside the grid instead of stretching the page; stacked
          over the rail, the page scrolls. */}
      <div className="flex min-w-0 flex-1 flex-col gap-1 xl:min-h-0">
        <div className="shrink-0 bg-surface p-3">
          <ReportingBoundary
            name="safety-disputes-summary"
            variant="compact"
            fallbackClassName="h-[106px]"
          >
            <DisputesSummaryCards />
          </ReportingBoundary>
        </div>

        {/* The table panel takes what the cards leave (`autoHeight` keeps a
            short list to its rows): the tabs on their own row over a
            hairline (Figma 6332:106602), then the view; the grid toolbar's own
            12px row inset is the view's top padding. */}
        <div className="flex min-h-[420px] flex-1 flex-col bg-surface xl:min-h-0">
          <div className="flex shrink-0 border-b border-line p-3">{tabs}</div>
          <div className="flex min-h-0 flex-1 flex-col px-3 pb-3">
            {view === "not_disputed" ? (
              <ReportingBoundary name="safety-disputes-candidates">
                <NotDisputedList onOpenNew={onOpenNew} />
              </ReportingBoundary>
            ) : (
              <ReportingBoundary name="safety-disputes-list">
                <DisputesTable state={view} />
              </ReportingBoundary>
            )}
          </div>
        </div>
      </div>
      <DisputesRail />
      {canWrite ? (
        <ReportingBoundary name="safety-disputes-new-dialog">
          <NewDisputeDialog
            open={newOpen}
            onOpenChange={onNewOpenChange}
            initialRecordKey={newRecordKey}
          />
        </ReportingBoundary>
      ) : null}
    </div>
  );
}
