import { ALL_COMPANIES, companySelection, type CompanySelection } from "@/shared/tenancy";

/**
 * The checked company ids while the popover is open — lower-cased, like the
 * canonical selection, so a row's uuid matches whatever case the API spells
 * it in. Empty = "All companies" checked.
 */
export type SelectionDraft = ReadonlySet<string>;

const EMPTY_DRAFT: SelectionDraft = new Set();

const key = (uuid: string): string => uuid.toLowerCase();

/** The draft the popover opens with: nothing checked for all, the selected ids otherwise. */
export const draftFromSelection = (selection: CompanySelection): SelectionDraft =>
  selection.kind === "all" ? EMPTY_DRAFT : new Set(selection.ids.map(key));

export const draftHas = (draft: SelectionDraft, uuid: string): boolean => draft.has(key(uuid));

/**
 * Whether the pinned "All companies" row is checked: no company checked, or
 * every one of them — both canonicalise to `all`, so both light the row.
 */
export const draftIsAll = (
  draft: SelectionDraft,
  companies: readonly { readonly uuid: string }[],
): boolean =>
  draft.size === 0 || (companies.length > 0 && companies.every((c) => draft.has(key(c.uuid))));

export const toggleDraft = (draft: SelectionDraft, uuid: string): SelectionDraft => {
  const next = new Set(draft);
  const id = key(uuid);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
};

/** The row's "Only" shortcut: that company and nothing else. */
export const onlyDraft = (uuid: string): SelectionDraft => new Set([key(uuid)]);

/** "Clear" and the "All companies" row: back to all. */
export const clearDraft = (): SelectionDraft => EMPTY_DRAFT;

/**
 * What Apply writes: `all` when no company or every company is checked,
 * otherwise the canonical (deduped, sorted) id list — one URL and one cache
 * key per scope, whatever order the boxes were ticked in.
 */
export const draftToSelection = (
  draft: SelectionDraft,
  companies: readonly { readonly uuid: string }[],
): CompanySelection => (draftIsAll(draft, companies) ? ALL_COMPANIES : companySelection(draft));
