"use client";

import { useCallback, useMemo, useRef, useState } from "react";

import type { AppSafetyInspectionsSchemasInspectionsDriverSummary as DriverSummary } from "@/shared/api/generated/models";
import { useDebouncedValue } from "@/shared/hooks";
import { InfiniteScrollSentinel, ReportingBoundary, useScopedRouter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/shared/ui/components/empty";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  QueryFilterError,
  QueryFilterPanel,
  rulesToFiltersParam,
  useUrlFilterRules,
  type FilterFieldOption,
} from "@/shared/ui/query-filters";

import { repairsSectionHref } from "../../lib/close-out";
import { driverName, hasSecondSeat } from "../../lib/matches";
import { MatchAnswerDialog } from "../../ui/matches/match-answer-dialog";
import { MatchAskDialog } from "../../ui/matches/match-ask-dialog";
import { AskDriverConfirm } from "../../ui/matches/match-card-parts";
import { MatchDismissDialog } from "../../ui/matches/match-dismiss-dialog";
import { MatchLinkDialog } from "../../ui/matches/match-link-dialog";
import { useAttentionUrlState } from "../hooks/use-attention-url-state";
import { useAttentionQueryConfig, useInspectionsAttention } from "../hooks/use-board-queries";
import {
  ATTENTION_FILTERS_PARAM,
  ATTENTION_KIND_CHIPS,
  buildAttentionParams,
  isAttentionNarrowed,
} from "../lib/attention-params";
import {
  AttentionQueue,
  type AttentionQueueHandlers,
  type MatchDialogTarget,
} from "./attention-queue";
import { AttentionToolbar } from "./attention-toolbar";
import { FmcsaRecordDialog } from "./fmcsa-record-dialog";
import { MarkOursDialog } from "./mark-ours-dialog";
import { PointsForecastRailCard } from "./points-forecast-rail-card";
import { SourcesRailCard } from "./sources-rail-card";

/** The panel reads our words for the kind, not the raw enum values. */
const FILTER_OPTIONS: Record<string, FilterFieldOption[]> = {
  kind: ATTENTION_KIND_CHIPS.map((chip) => ({ value: chip.value, label: chip.label })),
};

/** Which of the match dialogs is open, and for which card. */
type MatchDialog =
  | { kind: "link" | "answer" | "dismiss" | "ask-pick"; target: MatchDialogTarget }
  | { kind: "ask"; target: MatchDialogTarget; driver: DriverSummary };

/**
 * Safety › Inspections, "Needs attention" tab (Figma 6481:123434): the open
 * cards of `GET /safety/inspections/attention` (certify due, needs a person,
 * only on FMCSA, not our truck — each button the call its action names) in a
 * white panel, beside the 412px rail (where the list comes from, points coming
 * off) — panels 4px apart on the secondary background, as the Crashes board.
 * Since BAC-508 the queue is searched, filtered (the kind chips, Overdue, the
 * `query-config` panel) and paged on the server; the chips' counts come with
 * every page. Side by side (xl) the panel is held to the page's height: the
 * cards scroll inside their panel (the next page loads as the end comes into
 * view) and the rail's last panel runs to the bottom; stacked, the page
 * scrolls as before.
 */
export function InspectionsAttentionPanel() {
  const router = useScopedRouter();
  const scrollRef = useRef<HTMLDivElement>(null);

  const { kind, setKind, overdue, setOverdue } = useAttentionUrlState();
  const { data: queryConfig, isLoading: isConfigLoading } = useAttentionQueryConfig();
  const { rules, setRules } = useUrlFilterRules(ATTENTION_FILTERS_PARAM);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim(), 300);

  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const params = useMemo(
    () => buildAttentionParams({ search, kind, overdue, filters }),
    [search, kind, overdue, filters],
  );
  const attention = useInspectionsAttention(params);
  const meta = attention.data?.pages[0]?.meta;
  const items = attention.rows;
  const narrowed = isAttentionNarrowed({ search, kind, overdue, ruleCount: rules.length });

  const [fmcsaFor, setFmcsaFor] = useState<string | null>(null);
  const [markOursFor, setMarkOursFor] = useState<string | null>(null);
  const [matchDialog, setMatchDialog] = useState<MatchDialog | null>(null);
  // The dialog's open flag is separate from its target: closing clears only the
  // flag, so the copy keeps the card's names while the dialog animates out.
  const [matchDialogOpen, setMatchDialogOpen] = useState(false);
  const openMatchDialog = useCallback((dialog: MatchDialog) => {
    setMatchDialog(dialog);
    setMatchDialogOpen(true);
  }, []);
  const closeMatchDialog = useCallback((open: boolean) => {
    if (!open) setMatchDialogOpen(false);
  }, []);

  const handlers = useMemo<AttentionQueueHandlers>(
    () => ({
      onSeeFmcsa: setFmcsaFor,
      // A certify_due card's "Open truck … repairs" lands on the detail page's
      // "Repairs and sign-off" section, where repairs are recorded and signed.
      onOpenRepairs: (uuid) => router.push(repairsSectionHref(uuid)),
      onMarkOurs: setMarkOursFor,
      onLinkOther: (target) => openMatchDialog({ kind: "link", target }),
      onAskDriver: (target, driver) =>
        openMatchDialog(driver ? { kind: "ask", target, driver } : { kind: "ask-pick", target }),
      onRecordAnswer: (target) => openMatchDialog({ kind: "answer", target }),
      onDismiss: (target) => openMatchDialog({ kind: "dismiss", target }),
    }),
    [router, openMatchDialog],
  );

  const clearNarrowing = () => {
    setSearchInput("");
    setKind("all");
    setOverdue(false);
    setRules([]);
  };

  const fetchNext = useCallback(() => void attention.fetchNextPage(), [attention]);
  const dialogMatch = matchDialog?.target.match ?? null;
  const subjectLabel = dialogMatch?.subject.kind === "crash" ? "crash" : "inspection";

  return (
    // The table tab's 560px floor, so a short screen scrolls the page to a usable panel.
    <div className="flex min-h-[560px] flex-1 flex-col gap-1 xl:flex-row">
      <div
        ref={scrollRef}
        className="flex min-w-0 flex-1 flex-col gap-3 bg-surface p-3 xl:min-h-0 xl:overflow-y-auto"
      >
        <ReportingBoundary name="safety-inspections-attention" variant="compact">
          <AttentionToolbar
            kind={kind}
            onKindChange={setKind}
            overdue={overdue}
            onOverdueChange={setOverdue}
            search={searchInput}
            onSearchChange={setSearchInput}
            meta={meta}
            queryConfig={queryConfig}
            isConfigLoading={isConfigLoading}
            rules={rules}
            filtersOpen={filtersOpen}
            onFiltersOpenChange={setFiltersOpen}
          />
          <QueryFilterPanel
            config={queryConfig}
            rules={rules}
            onChange={setRules}
            options={FILTER_OPTIONS}
            open={filtersOpen}
            onClose={() => setFiltersOpen(false)}
          />
          {attention.isPending ? (
            <div className="flex flex-col gap-1.5" aria-hidden>
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-[92px] rounded-xl" />
              ))}
            </div>
          ) : attention.isError && !attention.data ? (
            <QueryFilterError
              isError
              error={attention.error}
              fallback="Couldn't load what needs attention."
              onRetry={() => void attention.refetch()}
              isRetrying={attention.isFetching}
            />
          ) : items.length === 0 ? (
            narrowed ? (
              <Empty className="rounded-xl border border-line bg-surface-card p-8">
                <EmptyHeader>
                  <EmptyTitle className="text-base">Nothing matches</EmptyTitle>
                  <EmptyDescription>
                    No open card matches this search and these filters.
                  </EmptyDescription>
                </EmptyHeader>
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-[10px]"
                  onClick={clearNarrowing}
                >
                  Clear search and filters
                </Button>
              </Empty>
            ) : (
              <Empty className="rounded-xl border border-line bg-surface-card p-8">
                <EmptyHeader>
                  <EmptyTitle className="text-base">Nothing needs attention</EmptyTitle>
                  <EmptyDescription>
                    Unmatched drivers, inspections only on FMCSA, units that aren’t yours and
                    repairs to sign show up here.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            )
          ) : (
            <>
              <AttentionQueue items={items} handlers={handlers} />
              <InfiniteScrollSentinel
                onVisible={fetchNext}
                disabled={!attention.hasNextPage || attention.isFetchingNextPage}
                resetKey={items.length}
                root={scrollRef.current}
              />
              <p className="text-center text-xs/5 font-medium text-label-tertiary">
                {attention.isFetchingNextPage
                  ? "Loading more…"
                  : attention.hasNextPage
                    ? `${items.length} of ${attention.total} cards`
                    : `${attention.total} ${attention.total === 1 ? "card" : "cards"}`}
              </p>
            </>
          )}
        </ReportingBoundary>
      </div>
      <aside className="flex min-w-0 flex-col gap-1 xl:min-h-0 xl:w-[412px] xl:shrink-0">
        <SourcesRailCard />
        {/* The last panel runs to the page's bottom; the boundary adds no box of its own. */}
        <div className="flex min-h-0 flex-1 flex-col">
          <ReportingBoundary name="safety-inspections-points-forecast" variant="compact">
            <PointsForecastRailCard />
          </ReportingBoundary>
        </div>
      </aside>

      <FmcsaRecordDialog
        inspectionUuid={fmcsaFor}
        onOpenChange={(open) => !open && setFmcsaFor(null)}
      />
      <MarkOursDialog
        inspectionUuid={markOursFor}
        onOpenChange={(open) => !open && setMarkOursFor(null)}
      />
      {matchDialog ? (
        <>
          <MatchLinkDialog
            open={matchDialogOpen && matchDialog.kind === "link"}
            onOpenChange={closeMatchDialog}
            matchUuid={matchDialog.target.matchUuid}
            subjectLabel={subjectLabel}
            secondSeat={hasSecondSeat(dialogMatch?.subject.kind ?? "inspection")}
          />
          <MatchAnswerDialog
            open={matchDialogOpen && matchDialog.kind === "answer"}
            onOpenChange={closeMatchDialog}
            matchUuid={matchDialog.target.matchUuid}
            askedName={driverName(dialogMatch?.asked_driver)}
          />
          <MatchDismissDialog
            open={matchDialogOpen && matchDialog.kind === "dismiss"}
            onOpenChange={closeMatchDialog}
            matchUuid={matchDialog.target.matchUuid}
            subjectLabel={subjectLabel}
          />
          <MatchAskDialog
            open={matchDialogOpen && matchDialog.kind === "ask-pick"}
            onOpenChange={closeMatchDialog}
            matchUuid={matchDialog.target.matchUuid}
            truckNumber={dialogMatch?.truck?.truck_number}
          />
          {matchDialog.kind === "ask" && dialogMatch ? (
            <AskDriverConfirm
              open={matchDialogOpen}
              onOpenChange={closeMatchDialog}
              match={dialogMatch}
              driver={matchDialog.driver}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
