import type { CrashActivityEntry } from "@/shared/api/generated/models";

/**
 * The crash Activity tab (`GET /crashes/{uuid}/activity`, handoff 39). Each
 * entry's kind picks its glyph, read off `action`: the first match wins, the
 * last is the catch-all. The backend's actions: `paged` / `page_acknowledged`
 * / `page_escalated` / `pages_closed`; `ticket_answered`, `test_required` /
 * `test_watch` / `test_recorded` / `test_not_done`; `file_added` /
 * `file_deleted`; `claim_opened`, `dispute_drafted`; `imported`,
 * `matched_fmcsa`; `reported`, `updated` and `register_added` are Updates.
 */
export type CrashActivityCategory = "paging" | "tests" | "files" | "matters" | "fmcsa" | "updates";

export interface CrashActivityCategoryDef {
  key: CrashActivityCategory;
  /** What a screen reader hears for the glyph. */
  label: string;
  /** Tested on the lowercased `action`; `null` = the catch-all, last. */
  match: RegExp | null;
}

export const CRASH_ACTIVITY_CATEGORIES: readonly CrashActivityCategoryDef[] = [
  { key: "paging", label: "Paging", match: /page/ },
  { key: "tests", label: "Tests and the ticket", match: /test|ticket/ },
  { key: "files", label: "Files", match: /file|upload|document/ },
  { key: "matters", label: "Claims and disputes", match: /claim|dispute|dataqs/ },
  { key: "fmcsa", label: "FMCSA", match: /fmcsa|import/ },
  { key: "updates", label: "Updates", match: null },
];

export const crashActivityCategory = (action: string): CrashActivityCategoryDef => {
  const lowered = action.toLowerCase();
  return (
    CRASH_ACTIVITY_CATEGORIES.find((c) => c.match === null || c.match.test(lowered)) ??
    CRASH_ACTIVITY_CATEGORIES[CRASH_ACTIVITY_CATEGORIES.length - 1]!
  );
};

/**
 * The feed's filter chips (the board's TapBar): the crash itself, what came
 * from its claims and the preventability review, and the entries with a
 * document. The board's "Calls and emails" has no source: the crash's
 * activity has no calls or emails (no write route for them yet).
 */
export type CrashActivityFilter = "all" | "crash" | "matters" | "documents";

const FILTER_LABELS: Record<CrashActivityFilter, string> = {
  all: "All",
  crash: "The crash",
  matters: "From the claims and review",
  documents: "With documents",
};

const filterOfCategory = (category: CrashActivityCategory): Exclude<CrashActivityFilter, "all"> =>
  category === "matters" ? "matters" : category === "files" ? "documents" : "crash";

export const crashActivityFilterOf = (action: string) =>
  filterOfCategory(crashActivityCategory(action).key);

/** The chips with their counts; a chip with nothing under it is left out ("All" always shows). */
export const crashActivityFilters = (
  entries: readonly Pick<CrashActivityEntry, "action">[],
): { value: CrashActivityFilter; label: string; count: number }[] => {
  const counts: Record<CrashActivityFilter, number> = {
    all: entries.length,
    crash: 0,
    matters: 0,
    documents: 0,
  };
  for (const entry of entries) counts[crashActivityFilterOf(entry.action)] += 1;
  return (Object.keys(FILTER_LABELS) as CrashActivityFilter[])
    .filter((value) => value === "all" || counts[value] > 0)
    .map((value) => ({ value, label: FILTER_LABELS[value], count: counts[value] }));
};

export const filterCrashActivity = <T extends Pick<CrashActivityEntry, "action">>(
  entries: readonly T[],
  filter: CrashActivityFilter,
): T[] =>
  filter === "all"
    ? [...entries]
    : entries.filter((entry) => crashActivityFilterOf(entry.action) === filter);

/**
 * The entry's moment as an ISO string the browser reads as UTC. The API's
 * times are UTC; one sent without an offset ("2026-11-24T13:20:00") would
 * otherwise be read as the viewer's local time, so it gets a "Z". The card
 * then shows it in the viewer's own zone.
 */
export const crashActivityUtc = (at: string | null | undefined): string | null => {
  const value = at?.trim();
  if (!value) return null;
  if (!/T\d{2}:\d{2}/.test(value)) return value;
  return /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) ? value : `${value}Z`;
};
