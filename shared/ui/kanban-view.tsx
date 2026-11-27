"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import { arrayMove } from "@dnd-kit/sortable";
import { useVirtualizer } from "@tanstack/react-virtual";

import {
  KanbanBoard,
  KanbanCard,
  KanbanCards,
  KanbanHeader,
  KanbanProvider,
  kanbanBoardClassName,
  kanbanCardClassName,
  kanbanCardsClassName,
  type DragEndEvent,
} from "@/shared/ui/components/kanban";
import { Card } from "@/shared/ui/components/card";
import { TableStatusDot } from "@/shared/ui/table-cells";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";
import { cn } from "@/shared/lib/cn";
import { revertOnFailedMove, type OptimisticMoveResult } from "./optimistic-move";

/* A card's drag sensors listen for mouse-down, touch-start and key-down —
   the keyboard one on ANY Space/Enter inside the card (the kanban primitive
   sets no activator node), where it also swallows the key. So anything
   interactive inside a card stops all three: typing a space, pressing a
   button by keyboard or selecting text must never start a drag. That includes
   what it portals (a picker list), whose React events still bubble through
   the card. */
export const stopKanbanDrag = (event: SyntheticEvent) => event.stopPropagation();
/** Spread on anything interactive inside a card (an input, a picker, a form). */
export const kanbanDragGuard = {
  onMouseDown: stopKanbanDrag,
  onTouchStart: stopKanbanDrag,
  onKeyDown: stopKanbanDrag,
};
/* A card's own actions (its chips, avatar and trash) also keep their clicks
   — those of their portalled pickers included — from the card, whose click
   usually opens the item. */
export const kanbanCardActionGuard = { ...kanbanDragGuard, onClick: stopKanbanDrag };

/**
 * Where a dropped card landed among the cards of its column that are on screen.
 * Persist with the neighbours, not the index: a column may be paged or filtered,
 * so `index` counts only what is loaded.
 */
export interface KanbanPlacement {
  /** The card right above it, `null` at the top. */
  afterId: string | null;
  /** The card right below it, `null` at the bottom. */
  beforeId: string | null;
  /** 0-based position among the column's loaded cards. */
  index: number;
}

/** A column header's status dot, on the app's status tokens. */
export type KanbanColumnTone = "red" | "amber" | "violet" | "green" | "neutral";

const TONE_DOT_CLASS: Record<KanbanColumnTone, string> = {
  red: "bg-status-red",
  amber: "bg-accent-orange",
  violet: "bg-accent-violet",
  green: "bg-accent-green",
  neutral: "bg-label-tertiary",
};

/* A header's count badge in a tone: the status colour on a light wash of it. */
const TONE_BADGE_CLASS: Record<KanbanColumnTone, string> = {
  red: "bg-status-red/12 text-status-red",
  amber: "bg-accent-orange/15 text-accent-orange",
  violet: "bg-accent-violet/12 text-accent-violet",
  green: "bg-accent-green/12 text-accent-green",
  neutral: "bg-surface text-label",
};

/**
 * The classes of a toned pill — the `refresh` header's count badge in its
 * `countTone` (status tokens). Reuse it where the same status shows outside the
 * board, e.g. a card dialog's status, so the colours match.
 */
export const kanbanToneBadgeClass = (tone: KanbanColumnTone): string => TONE_BADGE_CLASS[tone];

export interface KanbanColumnDef {
  /** Stable column id — also the value persisted when a card is dropped here. */
  id: string;
  label: string;
  /**
   * The column's true size when its cards are paged or filtered on the server.
   * Omitted → the header counts the cards on screen. A drag adjusts it at once,
   * before the server answers.
   */
  count?: number;
  /** Optional dot color (hex/css) shown in the header. Prefer `tone`. */
  color?: string;
  /** A status dot before the label, on the status tokens. Wins over `color`. */
  tone?: KanbanColumnTone;
  /**
   * `refresh` only: the count badge in this status colour (a light wash of it
   * under the number) instead of the neutral white pill — for boards whose
   * columns are states (Can't drive red, Overdue amber, …).
   */
  countTone?: KanbanColumnTone;
  /** One muted line under the header — e.g. the rule that puts a card in this column. */
  description?: ReactNode;
  /** Optional group id (matches `KanbanGroupDef.id`) for phase / swimlane rails. */
  group?: string;
  /**
   * `false` = a card dropped here snaps back and `onItemMove` never fires — a
   * column the backend can't hold yet (the claim board's In Progress).
   */
  acceptsDrops?: boolean;
}

export interface KanbanGroupDef {
  id: string;
  label: string;
  /** CSS color used for the rail background tint, border and label accent. */
  color: string;
  description?: string;
}

export interface KanbanViewProps<T> {
  columns: KanbanColumnDef[];
  items: T[];
  getId: (item: T) => string;
  /** Which column an item currently belongs to (must match a column id). */
  getColumn: (item: T) => string;
  renderCard: (item: T) => ReactNode;
  /**
   * Fired once when a card is dropped into a DIFFERENT column, with where it
   * landed there. Return the save's promise (`mutateAsync`) or `false` and the
   * card goes back when the save fails — without that it stays in the new
   * column while the server kept the old one, until `items` change.
   */
  onItemMove?: (
    itemId: string,
    toColumn: string,
    placement: KanbanPlacement,
  ) => OptimisticMoveResult;
  /**
   * Fired once when a card is dropped at another place in its OWN column. Without
   * it the new order is only on screen, until `items` change.
   */
  onItemReorder?: (
    itemId: string,
    column: string,
    placement: KanbanPlacement,
  ) => OptimisticMoveResult;
  /**
   * `false` → the board keeps no manual order (the server sorts each column):
   * a drop inside a card's own column snaps it back to where `items` put it,
   * instead of showing an order nobody stored. Moves between columns still
   * fire `onItemMove`. Default `true`.
   */
  reorderable?: boolean;
  /**
   * Read-only board: a drop snaps the card back to its column and
   * `onItemMove` never fires. Callers pass `!useCan("<entity>:update")`.
   */
  disabled?: boolean;
  /**
   * Optional group rails rendered under the columns. Columns reference their
   * group via `KanbanColumnDef.group`. Columns must be passed in group order
   * (the rail spans contiguous columns of the same group).
   */
  groups?: KanbanGroupDef[];
  /**
   * Minimum column width (any CSS length, e.g. `"260px"`). When set, columns
   * never shrink below it and the board scrolls horizontally to accommodate
   * the count. Leave undefined to keep the default fill-to-fit behavior.
   */
  minColumnWidth?: string;
  /**
   * With `minColumnWidth`: `fixed` (default) — every column is exactly that
   * wide and the board is as wide as its columns. `fill` — the columns share
   * the board's width (`minmax(minColumnWidth, 1fr)`), so a few columns fill a
   * wide screen, and the board scrolls sideways only once the window is
   * narrower than all of them at their minimum. Not with `groups` / `trailing`.
   */
  columnSizing?: "fixed" | "fill";
  /**
   * `refresh` — the design-refresh board (Figma 689:9827): grey rounded
   * columns that hug their cards, the count in a round badge right after the
   * label, borderless white cards, and no "empty" marker (a column footer is
   * the affordance there). `default` keeps the original look.
   */
  variant?: "default" | "refresh";
  /** Rendered under a column's cards — e.g. its "Create" row, inline create form or `KanbanLoadMore`. */
  renderColumnFooter?: (columnId: string) => ReactNode;
  /**
   * Rendered in a column with no cards on screen. Omitted → the `default`
   * variant shows a faint "empty", `refresh` shows nothing.
   */
  renderColumnEmpty?: (columnId: string) => ReactNode;
  /**
   * `false` → a read-only board with no drag-and-drop at all: no DnD context,
   * sensors or sortable wrappers, so cards are plain elements — clicks, focus
   * and text selection work as anywhere, no `kanbanCardActionGuard` needed —
   * and `onItemMove` / `onItemReorder` / `disabled` don't apply. For boards
   * whose columns are computed (by rules), not chosen. Default `true`.
   */
  draggable?: boolean;
  /**
   * Window each column's cards (`@tanstack/react-virtual`, measured heights)
   * once it holds more than 40 — for columns of hundreds of cards.
   * Needs `draggable={false}` (ignored with a dev warning otherwise) and a
   * bounded column height: the `minColumnWidth` layout, or a sized container.
   * Cards scrolled out of view are not in the DOM.
   */
  virtualize?: boolean;
  /**
   * `none` → the board draws no card chrome: no padding, background, border,
   * radius or shadow around `renderCard` — for cards that draw their own box.
   * The gap between cards stays. Default `default`.
   */
  cardChrome?: "default" | "none";
  /**
   * `draggable={false}` only: brings this card into view — on mount, when it
   * changes and again when `items` change (a refetch moving it to another
   * column). A virtualized column scrolls to it by index (so an off-screen,
   * unmounted card is reached); others `scrollIntoView({ block: "nearest" })`.
   * Clear it (`undefined` / `null`) once done to stop following refetches.
   */
  scrollToCardId?: string | null;
  /** `refresh` only: rendered at the right end of a column's header — e.g. its "…" menu. */
  renderColumnHeaderEnd?: (columnId: string) => ReactNode;
  /**
   * Rendered between a column's header and its cards, outside the sortable
   * list — a pinned block that is never dragged and takes no drops (the
   * candidates board's "Eligible again" group above Lead). It doesn't scroll
   * with the cards: keep it short or cap its own height.
   */
  renderColumnTop?: (columnId: string) => ReactNode;
  /**
   * `refresh` only: where the count sits. `inline` (default) — the round badge
   * right after the label. `end` — a bordered white pill at the header's right
   * end, vertically centred on the label and its `description` (the candidates
   * board, Figma 6958:117292). `countTone` doesn't apply to the `end` pill.
   */
  countPlacement?: "inline" | "end";
  /**
   * Rendered after the last column, inside the board's horizontal scroller — e.g.
   * an "Add column" button. Needs `minColumnWidth` (the scrolling layout) and no `groups`.
   */
  trailing?: ReactNode;
  className?: string;
}

type Row<T> = { id: string; name: string; column: string; item: T };

/* Columns this short render every card: windowing would only trade a stable
   first paint for estimated heights. */
const VIRTUALIZE_MIN_CARDS = 40;
const VIRTUAL_CARD_ESTIMATE = 96;

const seedRows = <T,>(
  items: T[],
  getId: (item: T) => string,
  getColumn: (item: T) => string,
): Row<T>[] =>
  items.map((item) => ({ id: getId(item), name: getId(item), column: getColumn(item), item }));

/* `size-auto`, not `h-auto`: the primitive's `size-full` survives an `h-*`
   override, and a grid item stretches to its track width on its own. */
const REFRESH_COLUMN_CLASS =
  "size-auto min-h-0 gap-1 divide-y-0 self-start rounded-[20px] border border-line bg-surface-card p-1 shadow-none";
/* `group/kanban-card`: a card's hover-only actions key off the whole card,
   padding included (`group-hover/kanban-card:`). */
const REFRESH_CARD_CLASS =
  "group/kanban-card gap-0 rounded-2xl border-0 bg-surface p-3 shadow-[0px_1px_1px_0px_rgba(109,109,109,0.25),0px_0px_1px_0px_rgba(167,167,167,0.25)]";
/* `cardChrome="none"`: the wrapper keeps only its layout. */
const BARE_CARD_CLASS =
  "gap-0 rounded-none border-0 bg-transparent p-0 py-0 shadow-none ring-0 text-inherit";

/**
 * Generic, reusable Kanban board over any item type. Maps items to the kibo-ui
 * kanban primitive (`shared/ui/components/kanban`), tracks column changes from
 * drag-and-drop, and calls `onItemMove` so the caller can persist (e.g. PATCH a
 * status). Local board state is seeded from `items` (server state) and reseeds
 * when `items` change — so an optimistic move is reconciled on refetch.
 *
 * Pass `groups` for a phase rail underneath: each contiguous run of columns
 * sharing a `group` renders one colored band with the phase label.
 */
export function KanbanView<T>({
  columns,
  items,
  getId,
  getColumn,
  renderCard,
  onItemMove,
  onItemReorder,
  reorderable = true,
  disabled = false,
  groups,
  minColumnWidth,
  columnSizing = "fixed",
  variant = "default",
  renderColumnFooter,
  renderColumnHeaderEnd,
  renderColumnTop,
  countPlacement = "inline",
  renderColumnEmpty,
  draggable = true,
  virtualize = false,
  cardChrome = "default",
  scrollToCardId,
  trailing,
  className,
}: KanbanViewProps<T>) {
  const useScrollLayout = Boolean(minColumnWidth);
  const fill = useScrollLayout && columnSizing === "fill";
  /* `fixed`: the grid is as wide as its columns (`w-max`) and the wrapper
     scrolls past it. `fill`: it takes the wrapper's width (`flex-1`); its
     min-content width — every column at its minimum — keeps it from shrinking
     further, so the wrapper scrolls only then. */
  const scrollGridClass = useScrollLayout && (fill ? "h-full w-auto flex-1" : "h-full w-max");
  const scrollGridStyle: CSSProperties | undefined = useScrollLayout
    ? { gridAutoColumns: fill ? `minmax(${minColumnWidth}, 1fr)` : minColumnWidth }
    : undefined;
  const isRefresh = variant === "refresh";
  const windowed = virtualize && !draggable;
  useEffect(() => {
    if (virtualize && draggable && process.env.NODE_ENV !== "production") {
      console.warn(
        "[KanbanView] `virtualize` needs `draggable={false}` (a drag needs every card mounted); rendering all cards.",
      );
    }
  }, [virtualize, draggable]);
  const [data, setData] = useState<Row<T>[]>([]);
  /* Cards per column as the caller's `items` have them — what a server `count`
     was counted with, so the header can follow a drag ahead of the refetch. */
  const seededCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      const column = getColumn(item);
      counts.set(column, (counts.get(column) ?? 0) + 1);
    }
    return counts;
    // `getColumn` is often inline; the seed effect below treats it the same way.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  // Keep the latest accessors in refs so the seed effect can depend on `items`
  // ONLY (getId/getColumn are often inline) — an in-flight drag isn't reset by
  // unrelated re-renders.
  const getIdRef = useRef(getId);
  const getColumnRef = useRef(getColumn);
  getIdRef.current = getId;
  getColumnRef.current = getColumn;
  // The caller's rows as of the latest render, for a snap-back that lands after
  // a failed save: by then `items` may be a newer array than the drop saw.
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const snapBack = () =>
    setData(seedRows(itemsRef.current, getIdRef.current, getColumnRef.current));

  useEffect(() => {
    // A static board renders `items` directly: no local copy to keep.
    if (draggable) setData(seedRows(items, getIdRef.current, getColumnRef.current));
  }, [items, draggable]);

  /* The static board's cards per column, straight from `items`. */
  const staticRows = useMemo(() => {
    const byColumn = new Map<string, Row<T>[]>();
    if (draggable) return byColumn;
    for (const row of seedRows(items, getId, getColumn)) {
      const list = byColumn.get(row.column);
      if (list) list.push(row);
      else byColumn.set(row.column, [row]);
    }
    return byColumn;
    // Same as the seed: `getId` / `getColumn` are often inline.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, draggable]);

  const handleDragEnd = (event: DragEndEvent) => {
    const id = String(event.active.id);
    const moved = data.find((d) => d.id === id);
    const original = items.find((it) => getId(it) === id);
    if (!moved || !original) return;
    const fromColumn = getColumn(original);
    const columnChanged = moved.column !== fromColumn;

    const refused =
      columnChanged && columns.find((column) => column.id === moved.column)?.acceptsDrops === false;
    if (disabled || refused) {
      // Snap back to what the caller gave — in a microtask, so it lands after the
      // provider's own final reorder, which runs right after this callback.
      queueMicrotask(() => setData(seedRows(items, getId, getColumn)));
      return;
    }

    /* The provider calls this BEFORE its own final in-column `arrayMove`, so the
       order the user sees after the drop is worked out here the same way. */
    const overId = event.over ? String(event.over.id) : null;
    let final = data;
    if (overId && overId !== id) {
      const from = data.findIndex((row) => row.id === id);
      const to = data.findIndex((row) => row.id === overId);
      if (from !== -1) final = arrayMove(data, from, to);
    }
    const columnIds = final.filter((row) => row.column === moved.column).map((row) => row.id);
    const index = columnIds.indexOf(id);
    const placement: KanbanPlacement = {
      afterId: columnIds[index - 1] ?? null,
      beforeId: columnIds[index + 1] ?? null,
      index,
    };

    if (columnChanged) {
      revertOnFailedMove(onItemMove?.(id, moved.column, placement), snapBack);
      return;
    }
    if (!reorderable) {
      // No stored order: put the card back (after the provider's own reorder).
      queueMicrotask(() => setData(seedRows(items, getId, getColumn)));
      return;
    }
    if (!onItemReorder) return;
    // Same column: a real move only if the card above it is not the one it had.
    const before = items.filter((it) => getColumn(it) === fromColumn).map(getId);
    const previousAfterId = before[before.indexOf(id) - 1] ?? null;
    if (previousAfterId !== placement.afterId) {
      revertOnFailedMove(onItemReorder(id, moved.column, placement), snapBack);
    }
  };

  const columnClassName = (group: KanbanGroupDef | undefined) =>
    isRefresh
      ? // In the scrolling layout a column is never taller than the board:
        // its cards scroll inside it, under the header and over the footer.
        cn(REFRESH_COLUMN_CLASS, useScrollLayout && "max-h-full")
      : cn("border-t-2", group ? "shadow-none" : "border-t-transparent");
  const columnStyle = (group: KanbanGroupDef | undefined): CSSProperties | undefined =>
    group
      ? {
          borderTopColor: group.color,
          /**
           * Light phase tint on the column body so the funnel
           * grouping reads at a glance even before scrolling to
           * the rail. Inline style intentionally overrides the
           * default `bg-secondary` baked into KanbanBoard.
           */
          backgroundColor: `${group.color}0E`,
        }
      : undefined;
  // The cards sit in a scroll area, which clips what they draw outside their
  // boxes — their 1px shadow, 2px deep under the last card. The padding is the
  // room for it.
  const cardsClassName = isRefresh ? "gap-1 px-px pt-px pb-0.5" : undefined;
  const cardClassName =
    cardChrome === "none"
      ? cn(isRefresh && "group/kanban-card", BARE_CARD_CLASS)
      : isRefresh
        ? REFRESH_CARD_CLASS
        : undefined;

  /* A card in a plain column scrolls into view here; a virtualized column
     (`VirtualCards`) scrolls to its own, which may not be mounted yet. */
  const staticRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (draggable || !scrollToCardId) return;
    const frame = requestAnimationFrame(() => {
      const card = staticRef.current?.querySelector(
        `[data-kanban-card-id="${CSS.escape(scrollToCardId)}"]`,
      );
      if (!card || card.closest('[data-slot="kanban-virtual-cards"]')) return;
      card.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, [scrollToCardId, items, draggable]);

  const renderHeader = (
    def: KanbanColumnDef | undefined,
    columnId: string,
    name: string,
    count: number,
    group: KanbanGroupDef | undefined,
  ) => {
    const dot = def?.tone ? (
      <span
        data-tone={def.tone}
        className={cn("size-2 shrink-0 rounded-full", TONE_DOT_CLASS[def.tone])}
        aria-hidden
      />
    ) : def?.color ? (
      <TableStatusDot color={def.color} className="shrink-0" />
    ) : null;
    const sub =
      def?.description !== undefined && def.description !== null ? (
        <p
          data-slot="kanban-column-description"
          className={cn(
            "truncate text-xs font-normal",
            isRefresh ? "text-label-secondary" : "text-muted-foreground",
          )}
        >
          {def.description}
        </p>
      ) : null;
    if (isRefresh && countPlacement === "end") {
      return (
        <KanbanHeader className="flex items-center gap-2 px-2 pt-1 pb-2">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <div className="flex min-w-0 items-center gap-2">
              {dot}
              <span className="truncate text-sm leading-[18px] font-semibold text-label">
                {name}
              </span>
            </div>
            {sub}
          </div>
          {renderColumnHeaderEnd ? (
            <span className="flex shrink-0 items-center">{renderColumnHeaderEnd(columnId)}</span>
          ) : null}
          <span
            data-slot="kanban-column-count"
            className="shrink-0 rounded-xl border border-line bg-surface px-[7px] py-[3px] text-xs text-label-secondary tabular-nums"
          >
            {count}
          </span>
        </KanbanHeader>
      );
    }
    if (isRefresh) {
      const row = (
        <>
          {dot}
          <span className="truncate text-sm font-semibold text-label">{name}</span>
          <span
            data-count-tone={def?.countTone}
            className={cn(
              "flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1 text-xs font-bold tabular-nums",
              TONE_BADGE_CLASS[def?.countTone ?? "neutral"],
            )}
          >
            {count}
          </span>
          {renderColumnHeaderEnd ? (
            <span className="ml-auto flex shrink-0 items-center">
              {renderColumnHeaderEnd(columnId)}
            </span>
          ) : null}
        </>
      );
      return sub ? (
        <KanbanHeader className="flex flex-col gap-0.5 px-2 py-1.5">
          <div className="flex items-center gap-2">{row}</div>
          {sub}
        </KanbanHeader>
      ) : (
        <KanbanHeader className="flex items-center gap-2 px-2 py-1.5">{row}</KanbanHeader>
      );
    }
    const row = (
      <>
        {dot}
        <span className="truncate text-[13px] font-medium tracking-tight">{name}</span>
        <span
          className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-medium tabular-nums"
          style={group ? { backgroundColor: `${group.color}26`, color: group.color } : undefined}
        >
          {count}
        </span>
      </>
    );
    const headerStyle = group ? { backgroundColor: `${group.color}14` } : undefined;
    return sub ? (
      <KanbanHeader className="flex flex-col gap-0.5 px-3 py-2" style={headerStyle}>
        <div className="flex items-center gap-2">{row}</div>
        {sub}
      </KanbanHeader>
    ) : (
      <KanbanHeader className="flex items-center gap-2 px-3 py-2" style={headerStyle}>
        {row}
      </KanbanHeader>
    );
  };

  const renderEmpty = (columnId: string) =>
    renderColumnEmpty ? (
      renderColumnEmpty(columnId)
    ) : !isRefresh ? (
      <p className="pointer-events-none px-3 pb-3 text-center text-[11px] italic text-muted-foreground/40">
        empty
      </p>
    ) : null;

  const board = draggable ? (
    <KanbanProvider
      columns={columns.map((c) => ({ id: c.id, name: c.label }))}
      data={data}
      onDataChange={setData}
      onDragEnd={handleDragEnd}
      className={cn(
        groups ? "gap-3" : undefined,
        // When scrolling horizontally, sizing is driven by `gridAutoColumns`
        // (see `scrollGridClass`) so the outer wrapper can scroll.
        scrollGridClass,
        className,
      )}
      style={scrollGridStyle}
    >
      {(column) => {
        const def = columns.find((c) => c.id === column.id);
        const onScreen = data.filter((d) => d.column === column.id).length;
        const count =
          def?.count === undefined
            ? onScreen
            : Math.max(0, def.count + onScreen - (seededCounts.get(column.id) ?? 0));
        const group = groups?.find((g) => g.id === def?.group);
        return (
          <KanbanBoard
            id={column.id}
            key={column.id}
            className={columnClassName(group)}
            style={columnStyle(group)}
          >
            {renderHeader(def, column.id, column.name, count, group)}
            {renderColumnTop?.(column.id)}
            <KanbanCards id={column.id} className={cardsClassName}>
              {(row: Row<T>) => (
                <KanbanCard
                  key={row.id}
                  id={row.id}
                  name={row.name}
                  column={row.column}
                  className={cardClassName}
                >
                  {renderCard(row.item)}
                </KanbanCard>
              )}
            </KanbanCards>
            {onScreen === 0 ? renderEmpty(column.id) : null}
            {renderColumnFooter?.(column.id)}
          </KanbanBoard>
        );
      }}
    </KanbanProvider>
  ) : (
    /* No DnD at all: the same grid and chrome the provider draws, with plain
       elements. DOM order is column by column, top to bottom, so Tab walks the
       board the way it reads. */
    <div
      ref={staticRef}
      data-slot="kanban-static"
      className={cn(
        "grid size-full auto-cols-fr grid-flow-col gap-4",
        groups ? "gap-3" : undefined,
        scrollGridClass,
        className,
      )}
      style={scrollGridStyle}
    >
      {columns.map((def) => {
        const rows = staticRows.get(def.id) ?? [];
        const group = groups?.find((g) => g.id === def.group);
        return (
          <section
            key={def.id}
            aria-label={def.label}
            className={cn(kanbanBoardClassName, "min-w-0 ring-transparent", columnClassName(group))}
            style={columnStyle(group)}
          >
            {renderHeader(def, def.id, def.label, def.count ?? rows.length, group)}
            {renderColumnTop?.(def.id)}
            {windowed && rows.length > VIRTUALIZE_MIN_CARDS ? (
              <VirtualCards
                rows={rows}
                renderCard={renderCard}
                listClassName={cardsClassName}
                cardClassName={cardClassName}
                gap={isRefresh ? 4 : 8}
                scrollToId={scrollToCardId}
              />
            ) : (
              /* A plain scroller, as the virtualized column's — not the Radix
                 `ScrollArea` the draggable board uses. Its viewport is `h-full`
                 of a column whose height is only capped (`max-h-full`), so the
                 percentage never resolves: the viewport grew with its cards and
                 the column clipped them instead of scrolling. Its inner
                 `display: table; min-width: 100%` box also let a wide chip push
                 cards past the column's width. `min-h-0` lets this shrink to
                 what the column has left, and it scrolls itself. */
              <div
                data-slot="kanban-static-cards"
                className="min-h-0 min-w-0 overflow-y-auto overscroll-contain"
              >
                <div className={cn(kanbanCardsClassName, cardsClassName)}>
                  {rows.map((row) => (
                    <Card
                      key={row.id}
                      data-kanban-card-id={row.id}
                      className={cn(kanbanCardClassName, "min-w-0", cardClassName)}
                    >
                      {renderCard(row.item)}
                    </Card>
                  ))}
                </div>
              </div>
            )}
            {rows.length === 0 ? renderEmpty(def.id) : null}
            {renderColumnFooter?.(def.id)}
          </section>
        );
      })}
    </div>
  );

  if (!groups?.length) {
    if (useScrollLayout) {
      return (
        /* A scroller clips what its children draw outside their boxes — the 2px
           ring of the column a card is dragged over. So it is 4px larger on every
           side (negative margin) and pads that back: the ring has room, and the
           columns stay where they were. */
        <div className="-m-1 flex h-[calc(100%+0.5rem)] min-h-0 w-[calc(100%+0.5rem)] items-start gap-2 overflow-x-auto p-1">
          {board}
          {trailing}
        </div>
      );
    }
    return board;
  }

  /**
   * Phase rail — same column count + gap as the board grid above so each rail
   * cell aligns to its contiguous run of stage columns. Uses an explicit
   * `gridTemplateColumns` so spans (multi-column rails) layout deterministically
   * regardless of how kibo-ui's grid resolves auto-cols-fr.
   */
  const rail: ReactNode[] = [];
  for (let i = 0; i < columns.length;) {
    const cur = columns[i]!;
    let j = i;
    while (j < columns.length && columns[j]!.group === cur.group) j += 1;
    const span = j - i;
    const group = groups.find((g) => g.id === cur.group);

    const labelInner = group ? (
      <>
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: group.color }}
          aria-hidden
        />
        <span>{group.label}</span>
        <span className="tabular-nums opacity-60" aria-hidden>
          ·&nbsp;{span}
        </span>
      </>
    ) : null;

    rail.push(
      <div
        key={`${cur.group ?? "_"}-${i}`}
        style={{
          gridColumn: `span ${span}`,
          ...(group
            ? {
                backgroundColor: `${group.color}14`,
                borderColor: `${group.color}33`,
                color: group.color,
              }
            : {}),
        }}
        className={cn("rounded-md border", !group && "border-transparent text-muted-foreground/50")}
      >
        {group?.description ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center justify-center gap-2 rounded-md px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] outline-none focus-visible:ring-2 focus-visible:ring-current/40"
                aria-label={`${group.label} phase`}
              >
                {labelInner}
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-[260px] text-xs leading-relaxed">
              <p className="font-semibold">{group.label}</p>
              <p className="text-muted-foreground">{group.description}</p>
            </TooltipContent>
          </Tooltip>
        ) : (
          <div className="flex items-center justify-center gap-2 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em]">
            {labelInner}
          </div>
        )}
      </div>,
    );
    i = j;
  }

  const railEl = (
    <div
      className={cn("grid gap-3", useScrollLayout && "w-max")}
      style={{
        gridTemplateColumns: useScrollLayout
          ? `repeat(${columns.length}, ${minColumnWidth})`
          : `repeat(${columns.length}, minmax(0, 1fr))`,
      }}
    >
      {rail}
    </div>
  );

  if (useScrollLayout) {
    // Board + rail share one horizontal scroller so labels always align under
    // their columns even at narrow viewports.
    return (
      <TooltipProvider delayDuration={150}>
        <div className="flex h-full min-h-0 w-full flex-col">
          <div className="flex min-h-0 flex-1 flex-col overflow-x-auto">
            <div className="flex min-h-0 min-w-max flex-1 flex-col gap-2">
              <div className="min-h-0 flex-1">{board}</div>
              {railEl}
            </div>
          </div>
        </div>
      </TooltipProvider>
    );
  }

  return (
    <TooltipProvider delayDuration={150}>
      <div className="flex h-full min-h-0 w-full flex-col gap-2">
        <div className="min-h-0 flex-1">{board}</div>
        {railEl}
      </div>
    </TooltipProvider>
  );
}

interface VirtualCardsProps<T> {
  rows: Row<T>[];
  renderCard: (item: T) => ReactNode;
  listClassName: string | undefined;
  cardClassName: string | undefined;
  /** px between cards — the list's own flex gap, which absolute rows can't use. */
  gap: number;
  /** Scroll this card (when it is in the column) into view, by index. */
  scrollToId: string | null | undefined;
}

/**
 * A static column's cards, windowed: only the cards in (and just around) the
 * column's scroll viewport are mounted, each measured once rendered, so cards
 * of any height scroll without jumps.
 */
function VirtualCards<T>({
  rows,
  renderCard,
  listClassName,
  cardClassName,
  gap,
  scrollToId,
}: VirtualCardsProps<T>) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => VIRTUAL_CARD_ESTIMATE,
    getItemKey: (index) => rows[index]?.id ?? index,
    overscan: 6,
    gap,
    // A first paint (and the server render) before the scroller is measured
    // shows a screenful, not an empty column.
    initialRect: { width: 0, height: 800 },
  });
  /* `rows` changes with the caller's `items`, so a refetch that moves the card
     here follows it. `smooth` isn't reliable with measured heights. */
  useEffect(() => {
    if (!scrollToId) return;
    const index = rows.findIndex((row) => row.id === scrollToId);
    if (index === -1) return;
    virtualizer.scrollToIndex(index, { align: "auto" });
    // The column itself may be off to the side of the board's scroller.
    scrollRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [scrollToId, rows, virtualizer]);
  return (
    <div
      ref={scrollRef}
      data-slot="kanban-virtual-cards"
      className="min-h-0 min-w-0 overflow-y-auto overscroll-contain"
    >
      <div className={cn(kanbanCardsClassName, listClassName, "block")}>
        <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const row = rows[virtualRow.index];
            if (!row) return null;
            return (
              <div
                key={virtualRow.key}
                data-index={virtualRow.index}
                ref={virtualizer.measureElement}
                className="absolute top-0 left-0 w-full"
                style={{ transform: `translateY(${virtualRow.start}px)` }}
              >
                <Card
                  data-kanban-card-id={row.id}
                  className={cn(kanbanCardClassName, "min-w-0", cardClassName)}
                >
                  {renderCard(row.item)}
                </Card>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
