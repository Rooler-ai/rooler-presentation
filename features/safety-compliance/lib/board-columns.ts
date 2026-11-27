import type { SafetyTone } from "@/entities/safety";
import type {
  ComplianceCheckRead,
  ComplianceItemRead,
  ItemAction,
} from "@/shared/api/generated/models";
import type { KanbanColumnTone } from "@/shared/ui";

import type { ComplianceGroup } from "../model/board";

import { complianceBoardColumn, groupComplianceItems } from "./board";
import { capitalize } from "@/shared/lib/format";

/**
 * The board's five read-only columns (no drag): Can't drive (`block`),
 * Overdue and Due soon (the `due` column split on `overdue_days`), Needs review
 * (`review`) and Checked and fine (`GET /compliance/checks`). Each item column
 * is paged on the server (`?group=`), so `count` is the server's and `items`
 * only what is loaded so far.
 */
export type ComplianceItemColumnId = "block" | "overdue" | "due_soon" | "review";
export type ComplianceColumnId = ComplianceItemColumnId | "checks";

interface ComplianceColumnBase {
  id: ComplianceColumnId;
  label: string;
  tone: SafetyTone;
  /** The column's rule — the header's info hint. */
  note: string;
  /** The line an empty column shows. */
  empty: string;
  count: number;
}

export interface ComplianceItemColumn extends ComplianceColumnBase {
  id: ComplianceItemColumnId;
  kind: "items";
  items: ComplianceItemRead[];
  /** Items of the column still on the server (`count` − loaded). */
  remaining: number;
  /** The server column (query) "Load more" pages: Overdue and Due soon share `due`. */
  source: ComplianceGroup;
}

export interface ComplianceChecksColumn extends ComplianceColumnBase {
  id: "checks";
  kind: "checks";
  items: ComplianceCheckRead[];
}

export type ComplianceColumn = ComplianceItemColumn | ComplianceChecksColumn;

type ColumnMeta = Pick<ComplianceColumnBase, "label" | "tone" | "note" | "empty">;

export const COMPLIANCE_COLUMN_META: Record<ComplianceColumnId, ColumnMeta> = {
  block: {
    label: "Can’t drive",
    tone: "danger",
    note: "Dispatch blocks these until the record is fixed.",
    empty: "Nothing is blocked.",
  },
  overdue: {
    label: "Overdue",
    tone: "warning",
    note: "Most overdue first.",
    empty: "Nothing is overdue.",
  },
  due_soon: {
    label: "Due soon",
    tone: "warning",
    note: "Next 90 days, soonest first. Owners are reminded 14, 7 and 1 days before.",
    empty: "Nothing due in the next 90 days.",
  },
  review: {
    label: "Needs review",
    tone: "attention",
    note: "A document came in; accept it or send it back.",
    empty: "Nothing waiting for review.",
  },
  checks: {
    label: "Checked and fine",
    tone: "success",
    note: "What Rooler checked and found in order, and what was fixed today.",
    empty: "No checks have run yet.",
  },
};

/**
 * A column's colour on the board — its header's count badge and the item
 * dialog's status: Can't drive red, Overdue and Due soon amber, Needs review
 * violet, Checked and fine green (the status tokens, `KanbanColumnDef.countTone`).
 */
export const COMPLIANCE_COLUMN_TONE: Record<ComplianceColumnId, KanbanColumnTone> = {
  block: "red",
  overdue: "amber",
  due_soon: "amber",
  review: "violet",
  checks: "green",
};

export const COMPLIANCE_COLUMN_IDS: readonly ComplianceColumnId[] = [
  "block",
  "overdue",
  "due_soon",
  "review",
  "checks",
];

const isOverdue = (item: Pick<ComplianceItemRead, "overdue_days">) => (item.overdue_days ?? 0) > 0;

/** The column an open item sits in: its `column`, the `due` one split on `overdue_days`. */
export const complianceItemColumnId = (
  item: Pick<ComplianceItemRead, "column" | "group" | "overdue_days">,
): ComplianceItemColumnId => {
  const column = complianceBoardColumn(item);
  if (column !== "due") return column;
  return isOverdue(item) ? "overdue" : "due_soon";
};

/** `YYYY-MM-DD` sorts as text; an item without a date goes last. */
const byDueOn = (a: ComplianceItemRead, b: ComplianceItemRead) => {
  if (!a.due_on && !b.due_on) return 0;
  if (!a.due_on) return 1;
  if (!b.due_on) return -1;
  return a.due_on < b.due_on ? -1 : a.due_on > b.due_on ? 1 : 0;
};

/** One server column's loaded items and how many it has in all (`columns` / `total`). */
export interface ComplianceLoadedColumn {
  items: readonly ComplianceItemRead[];
  total: number;
}

export interface ComplianceColumnsInput {
  block: ComplianceLoadedColumn;
  due: ComplianceLoadedColumn;
  review: ComplianceLoadedColumn;
  checks: readonly ComplianceCheckRead[];
  /**
   * How many of `due` are overdue, when the server says (the summary's
   * `overdue_count`, company-wide — the "All" scope only).
   */
  overdueTotal?: number;
}

const itemColumn = (
  id: ComplianceItemColumnId,
  source: ComplianceGroup,
  items: ComplianceItemRead[],
  count: number,
): ComplianceItemColumn => {
  const total = Math.max(count, items.length);
  return {
    id,
    kind: "items",
    ...COMPLIANCE_COLUMN_META[id],
    items,
    count: total,
    remaining: total - items.length,
    source,
  };
};

/**
 * The `due` column's overdue count. The server sends it by due date, oldest
 * first, so once a not-yet-overdue item (or the end) is loaded every overdue
 * one is; until then the summary's count is used when there is one, else the
 * rest is counted as overdue (the Overdue column's "Load more" pages it in).
 */
const overdueCount = (
  due: ComplianceLoadedColumn,
  loadedOverdue: number,
  overdueTotal: number | undefined,
): number => {
  const loadedAll = due.items.length >= due.total;
  if (loadedAll || due.items.some((item) => !isOverdue(item))) return loadedOverdue;
  const count = overdueTotal ?? due.total;
  return Math.min(Math.max(count, loadedOverdue), Math.max(due.total, loadedOverdue));
};

/**
 * The loaded pages + the server's counts → the five columns, in board order.
 * Overdue: most overdue first; Due soon: soonest `due_on` first, no date last;
 * Can't drive, Needs review and Checked and fine keep the server's order. Ties
 * keep the server's order (stable sort). Items are placed by their own
 * `column`, whichever query brought them, and each shows once.
 */
export const toComplianceColumns = ({
  block,
  due,
  review,
  checks,
  overdueTotal,
}: ComplianceColumnsInput): ComplianceColumn[] => {
  // An item that changed column between two queries' fetches shows once.
  const seen = new Set<string>();
  const loaded = [...block.items, ...due.items, ...review.items].filter((item) => {
    if (seen.has(item.uuid)) return false;
    seen.add(item.uuid);
    return true;
  });
  const groups = groupComplianceItems(loaded);
  const overdue = groups.due
    .filter(isOverdue)
    .sort((a, b) => (b.overdue_days ?? 0) - (a.overdue_days ?? 0));
  const dueSoon = groups.due.filter((item) => !isOverdue(item)).sort(byDueOn);
  const overdueTotalNow = overdueCount(due, overdue.length, overdueTotal);
  return [
    itemColumn("block", "block", groups.block, block.total),
    itemColumn("overdue", "due", overdue, overdueTotalNow),
    itemColumn("due_soon", "due", dueSoon, due.total - overdueTotalNow),
    itemColumn("review", "review", groups.review, review.total),
    {
      id: "checks",
      kind: "checks",
      ...COMPLIANCE_COLUMN_META.checks,
      items: [...checks],
      count: checks.length,
    },
  ];
};

/**
 * A confirm action that stands in for the item's other actions (the CDL in
 * place of a road test) — a step of its own: the checkbox shows once it's
 * picked, with "Back".
 */
export const CONFIRM_STEP_KEYS: ReadonlySet<string> = new Set(["accept_cdl_for_road_test"]);

export type CompactPrimaryAction =
  /** Runs straight from the card (a confirm action with nothing to tick). */
  | { action: ItemAction; mode: "run" }
  /** Needs a dialog, a checkbox or a step: the button opens the item's dialog. */
  | { action: ItemAction; mode: "drawer" }
  /** A link action (shown when the viewer can't run anything). */
  | { action: ItemAction; mode: "link" };

/**
 * The one action a compact card shows: the first runnable one (for someone
 * with `compliance:update`), else the first link. Only a confirm action with
 * no checkbox and no step runs in place; anything else opens the dialog.
 */
export const compactPrimaryAction = (
  item: Pick<ComplianceItemRead, "actions" | "confirm">,
  canUpdate: boolean,
): CompactPrimaryAction | null => {
  const actions = item.actions ?? [];
  const runnable = canUpdate ? actions.find((a) => a.kind !== "link") : undefined;
  if (runnable) {
    const inPlace =
      runnable.kind === "confirm" && !item.confirm && !CONFIRM_STEP_KEYS.has(runnable.key);
    return { action: runnable, mode: inPlace ? "run" : "drawer" };
  }
  const link = actions.find((a) => a.kind === "link");
  return link ? { action: link, mode: "link" } : null;
};

/** "Drivers 12 · With result 12" — a check's numeric evidence counts, in the server's order. */
export const evidenceCountEntries = (
  counts: ComplianceCheckRead["evidence_counts"],
): Array<{ key: string; label: string; value: number }> =>
  Object.entries(counts ?? {}).flatMap(([key, value]) => {
    if (typeof value !== "number" || !Number.isFinite(value)) return [];
    const words = key.replace(/_/g, " ").trim();
    if (!words) return [];
    const label = capitalize(words);
    return [{ key, label, value }];
  });
