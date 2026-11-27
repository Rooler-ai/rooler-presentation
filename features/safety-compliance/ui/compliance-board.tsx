"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { useMe } from "@/entities/user";
import { useSingleCompanyId } from "@/shared/tenancy";
import type { ComplianceCheckRead, ComplianceItemRead } from "@/shared/api/generated/models";
import { useUrlParam } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import {
  KanbanLoadMore,
  KanbanView,
  ReportingBoundary,
  SegmentedControl,
  type KanbanColumnDef,
} from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconInfoCircle } from "@/shared/ui/icons";

import { useComplianceItemParam } from "../hooks/use-compliance-item-param";
import {
  useComplianceChecks,
  useComplianceColumnItems,
  useComplianceSummary,
  type ComplianceColumnPages,
} from "../hooks/use-compliance-queries";
import { complianceListTotal } from "../lib/board";
import {
  COMPLIANCE_COLUMN_IDS,
  COMPLIANCE_COLUMN_META,
  COMPLIANCE_COLUMN_TONE,
  toComplianceColumns,
  type ComplianceColumnId,
  type ComplianceItemColumn,
  type ComplianceLoadedColumn,
} from "../lib/board-columns";
import {
  COMPLIANCE_SCOPES,
  isComplianceScope,
  type ComplianceGroup,
  type ComplianceScope,
} from "../model/board";

import { ComplianceCheckCard } from "./compliance-check-card";
import { ComplianceItemCompactCard } from "./compliance-item-compact-card";
import { ComplianceItemDialog } from "./compliance-item-dialog";

/** How long the item shown next after an action stays outlined. */
const FOCUS_MS = 2500;
/** A column's least width; wider screens share the rest between the five. */
const COLUMN_MIN_WIDTH = "300px";

/** One card on the board: an open item, or a passing check (read only). */
type BoardCard =
  | { kind: "item"; id: string; column: ComplianceColumnId; item: ComplianceItemRead }
  | { kind: "check"; id: string; column: "checks"; check: ComplianceCheckRead };

const getCardId = (card: BoardCard) => card.id;
const getCardColumn = (card: BoardCard) => card.column;

const isColumnId = (id: string): id is ComplianceColumnId =>
  (COMPLIANCE_COLUMN_IDS as readonly string[]).includes(id);

/** A column query's loaded items and its server count (`columns[group]`, else `total`). */
const loadedColumn = (
  data: ComplianceColumnPages | undefined,
  group: ComplianceGroup,
): ComplianceLoadedColumn => {
  const pages = data?.pages ?? [];
  const first = pages[0];
  return {
    items: pages.flatMap((page) => page.items),
    total: first ? (first.columns?.[group] ?? complianceListTotal(first)) : 0,
  };
};

/**
 * Safety · Compliance (handoff 05): a read-only five-column board — Can't
 * drive, Overdue, Due soon, Needs review, Checked and fine — computed from the
 * rules, so there is no drag. A card opens the item's dialog (`?item=`, the
 * task board's card dialog), where
 * every action runs.
 * The scope switch filters on the server; each item column is its own paged
 * query (`?group=` block / due / review; Overdue and Due soon split the due
 * one) with the task board's "Load more (N left)" footer. The column headers
 * carry the server's counts and an info hint with the column's rule. The board and its cards
 * are the company task board's (`features/task-board`): the same columns,
 * headers and card anatomy (`KanbanCardShell`). The route draws the title header and its actions
 * (`ComplianceHeaderActions`); the board fills the rest of the page, each
 * column scrolling on its own; the columns share the width and the board
 * scrolls sideways only below five times their least width. While another
 * scope loads, the last one stays on screen, dimmed, with a spinner by the
 * switch.
 */
export function ComplianceBoard() {
  // The one selected company (or the organization's only one); null under several.
  const singleCompanyId = useSingleCompanyId();
  const { companies } = useMe();
  const company = companies.find((c) => c.uuid === singleCompanyId) ?? null;
  // The scope lives in the URL (`?scope=`), so reload and back keep it.
  const [scopeParam, setScopeParam] = useUrlParam("scope", { method: "replace" });
  const scope: ComplianceScope = scopeParam && isComplianceScope(scopeParam) ? scopeParam : "all";
  const setScope = (next: ComplianceScope) => setScopeParam(next === "all" ? null : next);
  const [focusUuid, setFocusUuid] = useState<string | null>(null);
  const [, setItemUuid] = useComplianceItemParam();

  const blockQuery = useComplianceColumnItems(scope, "block");
  const dueQuery = useComplianceColumnItems(scope, "due");
  const reviewQuery = useComplianceColumnItems(scope, "review");
  const queries = { block: blockQuery, due: dueQuery, review: reviewQuery };
  const itemQueries = [blockQuery, dueQuery, reviewQuery];
  // The company-wide overdue count splits the due column for "All" before it's all loaded.
  const summary = useComplianceSummary(scope === "all");
  const checks = useComplianceChecks();

  const overdueTotal = scope === "all" ? summary.data?.overdue_count : undefined;
  const columns = useMemo(
    () =>
      toComplianceColumns({
        block: loadedColumn(blockQuery.data, "block"),
        due: loadedColumn(dueQuery.data, "due"),
        review: loadedColumn(reviewQuery.data, "review"),
        checks: checks.data ?? [],
        overdueTotal,
      }),
    [blockQuery.data, dueQuery.data, reviewQuery.data, checks.data, overdueTotal],
  );

  const cards = useMemo<BoardCard[]>(
    () =>
      columns.flatMap((column): BoardCard[] =>
        column.kind === "items"
          ? column.items.map((item) => ({
              kind: "item",
              id: item.uuid,
              column: column.id,
              item,
            }))
          : column.items.map((check, index) => ({
              kind: "check",
              id: `check:${check.item_uuid ?? check.rule_key}:${index}`,
              column: "checks",
              check,
            })),
      ),
    [columns],
  );

  const columnDefs = useMemo<KanbanColumnDef[]>(
    () =>
      columns.map((column) => ({
        id: column.id,
        label: column.label,
        count: column.count,
        countTone: COMPLIANCE_COLUMN_TONE[column.id],
      })),
    [columns],
  );

  const itemColumns = new Map(
    columns.flatMap((column): Array<[string, ComplianceItemColumn]> =>
      column.kind === "items" ? [[column.id, column]] : [],
    ),
  );

  const openItems = columns.reduce(
    (sum, column) => (column.kind === "items" ? sum + column.count : sum),
    0,
  );

  // The item an action leads to (a new review item, the same one reworded):
  // outlined for a moment and scrolled into view in whatever column it moved
  // to (`scrollToCardId` follows the refetch, virtualized columns included).
  // A resolved one has already left the board.
  const onNextItem = useCallback((next: ComplianceItemRead) => {
    if (next.resolved_at) return;
    setFocusUuid(next.uuid);
  }, []);

  useEffect(() => {
    if (!focusUuid) return;
    const timer = setTimeout(() => setFocusUuid(null), FOCUS_MS);
    return () => clearTimeout(timer);
  }, [focusUuid]);

  // A focused item not loaded in its column yet: nothing to scroll to.
  const scrollToCardId =
    focusUuid && cards.some((card) => card.id === focusUuid) ? focusUuid : null;

  const renderColumnFooter = (columnId: string) => {
    const column = itemColumns.get(columnId);
    if (!column || column.remaining <= 0) return null;
    const query = queries[column.source];
    if (!query.hasNextPage) return null;
    return (
      <KanbanLoadMore
        remaining={column.remaining}
        onLoadMore={() => void query.fetchNextPage()}
        loading={query.isFetchingNextPage}
      />
    );
  };

  const renderCard = (card: BoardCard) =>
    card.kind === "item" ? (
      <ComplianceItemCompactCard
        item={card.item}
        onOpen={setItemUuid}
        focused={card.item.uuid === focusUuid}
      />
    ) : (
      <ComplianceCheckCard check={card.check} />
    );

  /* Where the task board keeps its column "…" menu: the column's rule. */
  const renderColumnHeaderEnd = (columnId: string) =>
    isColumnId(columnId) ? (
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={`About ${COMPLIANCE_COLUMN_META[columnId].label}`}
            className="flex size-6 cursor-pointer items-center justify-center rounded-lg text-label-secondary hover:bg-surface-tertiary hover:text-label data-[state=open]:bg-surface-tertiary"
          >
            <IconInfoCircle className="size-4" aria-hidden />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs">
          {COMPLIANCE_COLUMN_META[columnId].note}
        </TooltipContent>
      </Tooltip>
    ) : null;

  const renderColumnEmpty = (columnId: string) => {
    if (columnId === "checks" && checks.isPending) {
      return (
        <div className="flex flex-col gap-1 px-px pb-0.5" aria-busy>
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-20 rounded-2xl" />
        </div>
      );
    }
    if (columnId === "checks" && checks.isError) {
      return (
        <CompactErrorFallback
          message="The checks couldn’t load."
          onRetry={() => void checks.refetch()}
        />
      );
    }
    return isColumnId(columnId) ? (
      <p className="px-2 pb-2 text-xs text-label-secondary">
        {COMPLIANCE_COLUMN_META[columnId].empty}
      </p>
    ) : null;
  };

  /* Another scope is on its way: `keepPreviousData` keeps the last one on
     screen meanwhile — dimmed, so it doesn't read as the new one. */
  const switchingScope = itemQueries.some((query) => query.isPlaceholderData);
  const itemsPending = itemQueries.some((query) => query.isPending);
  const itemsError = itemQueries.some((query) => query.isError);
  const itemsSuccess = itemQueries.every((query) => query.isSuccess);
  const counts = (blockQuery.data ?? dueQuery.data ?? reviewQuery.data)?.pages[0]?.counts;
  const companyName = company?.name ?? "your company";
  const description = `What has to be fixed, filed or checked for drivers, trucks and ${companyName} itself, with the rule behind each item. Checked every 8 hours and whenever a record changes.`;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
        <SegmentedControl
          ariaLabel="Show"
          value={scope}
          onValueChange={setScope}
          options={COMPLIANCE_SCOPES.map(({ value, label }) => ({
            value,
            label: counts?.[value] === undefined ? label : `${label} · ${counts[value]}`,
          }))}
        />
        {switchingScope ? <Spinner className="size-4 shrink-0 text-label-tertiary" /> : null}
        <p
          className="min-w-0 flex-[1_1_320px] text-sm text-label-secondary xl:truncate"
          title={description}
        >
          {description}
        </p>
      </div>

      {itemsSuccess && openItems === 0 ? (
        <p
          role="status"
          className="shrink-0 rounded-lg border border-accent-green/40 bg-accent-green/10 px-3 py-2 text-sm text-label"
        >
          Nothing to do: nothing is blocked, due or waiting for review
          {scope === "all" ? "" : " in this view"}.
        </p>
      ) : null}

      <ReportingBoundary name="compliance-board" variant="compact">
        {itemsPending ? (
          <div className="flex min-h-0 flex-1 items-start gap-2 overflow-x-auto" aria-busy>
            {COMPLIANCE_COLUMN_IDS.map((id) => (
              <div
                key={id}
                className="flex h-72 flex-1 shrink-0 flex-col gap-1 rounded-[20px] border border-line bg-surface-card p-1"
                style={{ minWidth: COLUMN_MIN_WIDTH }}
              >
                <Skeleton className="m-1.5 h-5 w-32" />
                <Skeleton className="h-24 rounded-2xl" />
                <Skeleton className="h-24 rounded-2xl" />
              </div>
            ))}
          </div>
        ) : itemsError ? (
          <CompactErrorFallback
            message="The compliance items couldn’t load."
            onRetry={() => {
              for (const query of itemQueries) if (query.isError) void query.refetch();
            }}
          />
        ) : (
          <div
            className={cn(
              "relative min-h-0 flex-1 transition-opacity duration-200",
              switchingScope && "opacity-50",
            )}
            aria-busy={switchingScope || undefined}
          >
            <KanbanView<BoardCard>
              variant="refresh"
              draggable={false}
              virtualize
              scrollToCardId={scrollToCardId}
              className="gap-2"
              minColumnWidth={COLUMN_MIN_WIDTH}
              columnSizing="fill"
              columns={columnDefs}
              items={cards}
              getId={getCardId}
              getColumn={getCardColumn}
              renderCard={renderCard}
              renderColumnHeaderEnd={renderColumnHeaderEnd}
              renderColumnEmpty={renderColumnEmpty}
              renderColumnFooter={renderColumnFooter}
            />
          </div>
        )}
      </ReportingBoundary>

      <ComplianceItemDialog onNextItem={onNextItem} />
    </div>
  );
}
