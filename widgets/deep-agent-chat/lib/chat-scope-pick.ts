/**
 * The chat's company pill, as pure rules: what one click on a company does to
 * the chat's selection, and what the pill says for it. The selection is the
 * shared `CompanySelection` (`all` or a list), so the header and the cache key
 * come from the same tenancy helpers the page uses.
 */
import { ALL_COMPANIES, companySelection, type CompanySelection } from "@/shared/tenancy";

export interface ChatScopeRow {
  readonly uuid: string;
  readonly name?: string | null;
}

const lower = (id: string) => id.toLowerCase();

/** The ids a selection names, lower-cased — every accessible one for `all`. */
export const selectedIds = (
  selection: CompanySelection,
  accessible: readonly ChatScopeRow[],
): ReadonlySet<string> =>
  new Set(
    (selection.kind === "all" ? accessible.map((row) => row.uuid) : selection.ids).map(lower),
  );

/**
 * One company's row clicked: added to or removed from the selection. Under `all`
 * a click means "all but this one"; taking out the last one, or ticking every
 * company, is `all` again — the pill never shows an empty chat.
 */
export const toggleChatCompany = (
  selection: CompanySelection,
  uuid: string,
  accessible: readonly ChatScopeRow[],
): CompanySelection => {
  const ids = new Set(selectedIds(selection, accessible));
  const id = lower(uuid);
  if (ids.has(id)) ids.delete(id);
  else ids.add(id);
  const everyAccessible =
    accessible.length > 0 && accessible.every((row) => ids.has(lower(row.uuid)));
  return ids.size === 0 || everyAccessible ? ALL_COMPANIES : companySelection(ids);
};

/** The pill's words: "All companies", the one company's name, or a count. */
export const chatScopeLabel = (
  selection: CompanySelection,
  accessible: readonly ChatScopeRow[],
): string => {
  if (selection.kind === "all") return "All companies";
  const named = selection.ids
    .map((id) => accessible.find((row) => lower(row.uuid) === lower(id)))
    .filter((row): row is ChatScopeRow => row !== undefined);
  if (selection.ids.length === 1) return named[0]?.name?.trim() || "1 company";
  return `${selection.ids.length} companies`;
};
