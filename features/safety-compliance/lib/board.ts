import type { SafetyTone } from "@/entities/safety";
import type {
  ComplianceItemList,
  ComplianceItemRead,
  HistoryEntry,
} from "@/shared/api/generated/models";
import { titleCase } from "@/shared/lib/format";

import {
  COMPLIANCE_GROUP_TONE,
  COMPLIANCE_ITEM_SCOPE_LABEL,
  isComplianceGroup,
  type ComplianceGroup,
  type ComplianceScope,
} from "../model/board";

/**
 * The board column an open item sits in: its `column` (every blocking item,
 * a blocking medical review included, is `block`), else its rule's `group`
 * from an older payload. A value this build doesn't know lands under "due"
 * rather than vanishing.
 */
export const complianceBoardColumn = (
  item: Pick<ComplianceItemRead, "column" | "group">,
): ComplianceGroup => {
  const column = item.column ?? item.group;
  return isComplianceGroup(column) ? column : "due";
};

/**
 * The list split into the board's three columns (by `column`), keeping the
 * server's order inside each.
 */
export const groupComplianceItems = (
  items: readonly ComplianceItemRead[],
): Record<ComplianceGroup, ComplianceItemRead[]> => {
  const groups: Record<ComplianceGroup, ComplianceItemRead[]> = { block: [], due: [], review: [] };
  for (const item of items) groups[complianceBoardColumn(item)].push(item);
  return groups;
};

/**
 * A page of `GET /compliance/items` (`{items, meta}`, the standard querykit
 * paging). Only `items` and `meta` are read here, so a partial page (a test
 * fixture, an optimistic cache entry) is accepted too.
 */
type CompliancePage = Pick<ComplianceItemList, "items"> & {
  meta?: Partial<ComplianceItemList["meta"]>;
};

/** How many items match the page's `scope` + `group` on the server. */
export const complianceListTotal = (list: CompliancePage): number =>
  list.meta?.total ?? list.items.length;

/** The next page to ask for after `pages` (1-based), or `undefined` once all are loaded. */
export const complianceNextPage = (pages: readonly CompliancePage[]): number | undefined => {
  const last = pages[pages.length - 1];
  if (!last) return undefined;
  const hasNext =
    last.meta?.has_next ??
    pages.reduce((sum, page) => sum + page.items.length, 0) < complianceListTotal(pages[0] ?? last);
  return hasNext && last.items.length > 0 ? pages.length + 1 : undefined;
};

/** The neutral chip on a card: "Driver" / "Truck" / "Trailer" / "Company". */
export const complianceScopeChip = (scope: string): string =>
  COMPLIANCE_ITEM_SCOPE_LABEL[scope] ?? titleCase(scope);

/**
 * The due label's colour: red when overdue or blocking (a blocking review
 * reads "Can’t drive until accepted"); otherwise its column's own.
 */
export const complianceDueTone = (
  item: Pick<ComplianceItemRead, "column" | "group" | "overdue_days">,
): SafetyTone => {
  if ((item.overdue_days ?? 0) > 0) return "danger";
  return COMPLIANCE_GROUP_TONE[complianceBoardColumn(item)];
};

/** A rule chip: "49 CFR 391.45", and for a whole Part "49 CFR Part 367". */
export const cfrChipLabel = (cfr: string): string => {
  const value = cfr.trim();
  if (/^part\s+/i.test(value)) return `49 CFR Part ${value.replace(/^part\s+/i, "")}`;
  if (/^\d+$/.test(value)) return `49 CFR Part ${value}`;
  return `49 CFR ${value}`;
};

/** Does an item belong in the list of this scope? */
export const itemInScope = (item: Pick<ComplianceItemRead, "scope">, scope: ComplianceScope) => {
  switch (scope) {
    case "all":
      return true;
    case "drivers":
      return item.scope === "driver";
    case "units":
      return item.scope === "truck" || item.scope === "trailer";
    case "company":
      return item.scope === "company";
  }
};

/**
 * An action's result into a cached list (handoff 05: `ActionResult.item` is
 * the item the page shows next — the same one changed, a different one such
 * as the new review item, or the resolved one). The acted card is replaced in
 * place by the next item while that is open and in scope, and dropped
 * otherwise; the refetch that follows settles the counts.
 */
export const applyNextItem = <L extends CompliancePage>(
  list: L,
  actedUuid: string,
  next: ComplianceItemRead,
  scope: ComplianceScope,
  column?: ComplianceGroup,
): L => applyNextItemToPages({ pages: [list] }, actedUuid, next, scope, column).pages[0] ?? list;

/**
 * `applyNextItem` over a column's loaded pages (an infinite query's data): the
 * next item stays in this column's list only while it belongs to `column`; when
 * the acted card isn't loaded, it goes at the end of the last page.
 */
export const applyNextItemToPages = <T extends { pages: CompliancePage[] }>(
  data: T,
  actedUuid: string,
  next: ComplianceItemRead,
  scope: ComplianceScope,
  column?: ComplianceGroup,
): T => {
  const keep =
    !next.resolved_at &&
    itemInScope(next, scope) &&
    (column === undefined || complianceBoardColumn(next) === column);
  let placed = false;
  const pages = data.pages.map((page) => {
    const items: ComplianceItemRead[] = [];
    for (const item of page.items) {
      if (item.uuid === actedUuid) {
        if (keep && !placed) {
          items.push(next);
          placed = true;
        }
        continue;
      }
      if (item.uuid === next.uuid) continue;
      items.push(item);
    }
    return { ...page, items };
  });
  const last = pages[pages.length - 1];
  if (keep && !placed && last) last.items.push(next);
  return { ...data, pages };
};

const shortDateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const shortDateYearFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** A history row's "when": "Today", "Oct 5", or "Oct 5, 2025" from another year. */
export const complianceWhen = (at: string, now: Date = new Date()): string => {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return "—";
  if (sameDay(date, now)) return "Today";
  return date.getFullYear() === now.getFullYear()
    ? shortDateFormatter.format(date)
    : shortDateYearFormatter.format(date);
};

/** The card footer's tail after the owner: " · raised Oct 20 · 1 comment". */
export const complianceRaisedLine = (
  item: Pick<ComplianceItemRead, "raised_at" | "comments_count">,
  now: Date = new Date(),
): string => {
  const when = complianceWhen(item.raised_at, now);
  const raised = `raised ${when === "Today" ? "today" : when}`;
  const comments = item.comments_count ?? 0;
  if (comments <= 0) return raised;
  return `${raised} · ${comments} ${comments === 1 ? "comment" : "comments"}`;
};

/** A history row's "what": the event's text, or "{author}: {comment}". */
export const historyEntryText = (entry: Pick<HistoryEntry, "kind" | "text" | "by">): string =>
  entry.kind === "comment" && entry.by?.name ? `${entry.by.name}: ${entry.text}` : entry.text;
