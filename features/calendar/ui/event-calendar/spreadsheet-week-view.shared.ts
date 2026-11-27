import { isSameDay, startOfDay } from "date-fns";

import type { CalendarEvent } from "../../model/types";

/**
 * Column widths (px) — keep the header and body grids aligned.
 *
 * Everything but `day` is fixed; `day` is the MINIMUM for a day column. The
 * board stretches to the viewport by widening the seven day columns over that
 * floor (see `useStretchedDayWidth`), because they are the only columns whose
 * content scales with the space given to it.
 */
export const COL = {
  idx: 32,
  name: 208,
  // name / truck / trailer are DEFAULTS — the board sizes them by content
  // (`useContentColumnWidths`); these hold until the first measurement.
  truck: 88,
  trailer: 88,
  label: 56,
  day: 116,
  gross: 88,
  reach: 96,
  miles: 84,
  perMile: 68,
  balance: 96,
} as const;

/**
 * Every column except the seven day columns — the part that never stretches.
 * The identity columns (name, truck, trailer) are sized by content, so their
 * widths come in; `COL` holds only their defaults.
 */
export const fixedColsWidth = (identity: { name: number; truck: number; trailer: number }) =>
  COL.idx +
  identity.name +
  identity.truck +
  identity.trailer +
  COL.label +
  COL.gross +
  COL.reach +
  COL.miles +
  COL.perMile +
  COL.balance;

export const SUB_ROW_H = 22; // height of each Rate / Load# / Miles sub-row
export const ROW_H = SUB_ROW_H * 3;

export const fmtMoney = (n: number) => `$${Math.round(n).toLocaleString()}`;

// Signed dollar amount, e.g. "+$1,200" / "-$900".
export const signedMoney = (n: number) => `${n >= 0 ? "+" : "-"}${fmtMoney(Math.abs(n))}`;

/**
 * A signed aggregate (Plan Reach, Total Gross / balance). The sheet writes these
 * as plain figures on a white cell and lets the minus sign — in red — carry the
 * meaning, so no tint block here.
 */
export const signedTint = (value: number) => (value >= 0 ? "" : "gb-negative");

/**
 * The Total Gross / balance treatment: a green or red block behind the figure,
 * matching the default calendar's cell for the same number. Unlike
 * {@link signedTint}, a positive value is stated rather than left plain — the
 * board is read to answer "who is above target", and an unmarked cell answers
 * that no more clearly than an empty one.
 */
export const signedFill = (value: number) =>
  value >= 0 ? "gb-signed-positive" : "gb-signed-negative";

/** ENROUTE — the sheet's solid blue block, on every in-progress day of a route. */
export const ENROUTE_BLUE = "gb-status gb-status-enroute";

/**
 * The sheet's status blocks: one saturated fill per kind of day, white bold
 * label (light fills flip to dark text in `spreadsheet-week-view.css`). The API
 * hands each event one of the calendar's `EventColor`s, which map onto the
 * board's own palette — blue routes, salmon HOME, orange SHOP / TRUCK TOWED,
 * red STUCK / LATE, green NEW DRIVER, teal REST. Drafts are the sheet's yellow
 * so an unconfirmed day never reads as a booked one.
 */
export const statusColorClasses = (event: CalendarEvent): string => {
  if (event.objectType === "draft") return "gb-status gb-status-draft";
  switch (event.color) {
    case "rose":
      return "gb-status gb-status-home";
    case "orange":
    case "yellow":
      return "gb-status gb-status-shop";
    case "red":
      return "gb-status gb-status-alert";
    case "emerald":
      return "gb-status gb-status-new";
    case "cyan":
      return "gb-status gb-status-rest";
    case "violet":
    case "indigo":
      return "gb-status gb-status-other";
    default:
      return "gb-status gb-status-enroute";
  }
};

// "load"     — the column an item's rate / title / miles are written in
// "status"   — single-day event-type entry (HOME, SHOP, …): colored label
// "enroute"  — a day of a route in progress: just ENROUTE
export type CellKind = "load" | "status" | "enroute";
export interface DayCell {
  event: CalendarEvent;
  kind: CellKind;
}

const isMultiDayEvent = (e: CalendarEvent) => !isSameDay(new Date(e.start), new Date(e.end));

/**
 * A single-day event-type entry (HOME, SHOP, …) is an exception that owns its
 * one column outright, over whatever route runs underneath. Everything with
 * figures to write — loads, drafts, multi-day entries — is an "item" and needs
 * a column to write them in.
 */
const isItem = (e: CalendarEvent) => !(e.objectType === "event" && !isMultiDayEvent(e));

const covers = (e: CalendarEvent, day: Date) => {
  const start = new Date(e.start);
  const end = new Date(e.end);
  return isSameDay(day, start) || isSameDay(day, end) || (day > start && day < end);
};

/**
 * The exception owning this column, if any. `planRowDetails` and
 * {@link resolveCell} MUST agree on this: the planner skips these columns and
 * the renderer paints the status block over them, and if the two definitions
 * drift apart the planner either wastes a usable column or plans an item's
 * figures underneath a block that hides them.
 */
const exceptionOn = (driverEvents: CalendarEvent[], day: Date): CalendarEvent | undefined =>
  driverEvents.find((e) => !isItem(e) && covers(e, day));

/** The rightmost unclaimed column at or before `from`; `null` when there is none. */
const rightmostFree = (taken: Set<number>, from: number): number | null => {
  for (let column = from; column >= 0; column--) if (!taken.has(column)) return column;
  return null;
};

/** The leftmost unclaimed column in the week; `null` when every one is claimed. */
const leftmostFree = (taken: Set<number>, columns: number): number | null => {
  for (let column = 0; column < columns; column++) if (!taken.has(column)) return column;
  return null;
};

/**
 * The rightmost column of the week this item reaches: the column of its own
 * last day, or the last column on screen when it runs on past the week. `-1`
 * when the item falls outside the week entirely.
 *
 * The clamp is the first half of the fix for a route crossing the week edge:
 * its figures used to be written on its true end day, which is not a column
 * this week — so the row printed ENROUTE everywhere and the figures nowhere,
 * while Gross still counted the money.
 */
const lastColumnOf = (event: CalendarEvent, days: Date[]): number => {
  const first = days[0];
  const last = days[days.length - 1];
  if (!first || !last) return -1;
  const start = startOfDay(new Date(event.start));
  const end = startOfDay(new Date(event.end));
  if (end < startOfDay(first) || start > startOfDay(last)) return -1;
  return end > startOfDay(last) ? days.length - 1 : days.findIndex((d) => isSameDay(d, end));
};

/**
 * Which column each of a row's items writes its figures in.
 *
 * A sheet row is three merged sub-rows and stays that way — one item per
 * column. So when two items want the same column (two loads running
 * concurrently, or both delivering after the week ends), the row packs their
 * figures into the columns to the LEFT instead of dropping one:
 *
 *     26 AUG    27 AUG    28 AUG    29 AUG           30 AUG
 *     ENROUTE   ENROUTE   ENROUTE   Sardor-test-1    Sardor-test-2
 *
 * The date above a packed cell no longer matches the delivery — deliberately.
 * The sheet used to show ONE item per driver per day, so the second of two
 * concurrent loads existed nowhere on the board while the row's Gross still
 * counted it; a figure the reader had no way to account for. A column that is
 * off by a day is worth more than a load that is invisible.
 *
 * Items are packed right-to-left in reverse order, so the row still reads
 * left-to-right in the order the loads do.
 */
export interface RowPlan {
  /** Event id → index into `days` of the column holding its figures. */
  detailsColumn: Record<string, number>;
}

export function planRowDetails(driverEvents: CalendarEvent[], days: Date[]): RowPlan {
  const detailsColumn: Record<string, number> = {};
  if (days.length === 0) return { detailsColumn };

  // Same order the default calendar lays its bars out in: by start, longest
  // first — so the two views agree on which load comes "first".
  const items = driverEvents.filter(isItem).sort((a, b) => {
    const byStart = new Date(a.start).getTime() - new Date(b.start).getTime();
    return byStart !== 0 ? byStart : new Date(b.end).getTime() - new Date(a.end).getTime();
  });

  // A column an exception owns is spoken for before anything is allocated:
  // `resolveCell` paints the status block over it, so an item planned there
  // would show ENROUTE on its other days and its figures nowhere at all.
  const taken = new Set<number>();
  days.forEach((day, column) => {
    if (exceptionOn(driverEvents, day)) taken.add(column);
  });

  // Pass 1 — right-packed, in reverse, so the row reads left to right in the
  // order the loads do: the last item claims the rightmost column it reaches,
  // the one before it the next column to its left. An item's own days are
  // contiguous and end at `last`, so this walks them before spilling left.
  const overflow: CalendarEvent[] = [];
  for (let i = items.length - 1; i >= 0; i--) {
    const event = items[i];
    if (!event) continue;
    const last = lastColumnOf(event, days);
    if (last < 0) continue; // outside this week — nothing to place
    const column = rightmostFree(taken, last);
    if (column === null) {
      overflow.push(event);
      continue;
    }
    detailsColumn[event.id] = column;
    taken.add(column);
  }

  // Pass 2 — items with nothing free at or before their own last day, which is
  // what a cluster of deliveries early in the week produces. They take free
  // columns to the right rather than vanish: three loads all delivering Monday
  // used to leave two of them off the board entirely while six columns sat
  // empty and Gross still counted their money.
  overflow.reverse().forEach((event) => {
    const column = leftmostFree(taken, days.length);
    if (column === null) return; // more items than the week has columns
    detailsColumn[event.id] = column;
    taken.add(column);
  });

  return { detailsColumn };
}

/** What one driver/day cell shows. `null` → nothing here; the caller drops in a droppable. */
export function resolveCell(
  driverEvents: CalendarEvent[],
  dayIndex: number,
  days: Date[],
  plan: RowPlan,
): DayCell | null {
  const day = days[dayIndex];
  if (!day) return null;

  // An exception overrides the route for its one day, as it always has — and
  // `planRowDetails` keeps every item's figures out of this column.
  const dayException = exceptionOn(driverEvents, day);
  if (dayException) return { event: dayException, kind: "status" };

  const covering = driverEvents.filter((e) => covers(e, day));

  // The item whose figures this column holds — looked up across the whole row,
  // not just what covers today, because a packed column sits left of its span.
  const detailed = driverEvents.find((e) => plan.detailsColumn[e.id] === dayIndex);
  if (detailed) return { event: detailed, kind: "load" };

  if (covering.length === 0) return null;

  // A day of a route in progress: its figures are written in another column.
  const main = covering.find(isMultiDayEvent) ?? covering[0];
  return main ? { event: main, kind: "enroute" } : null;
}
