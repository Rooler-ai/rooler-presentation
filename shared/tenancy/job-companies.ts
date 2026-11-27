import { companySelection, type CompanySelection } from "./company-selection";

/** A company row as the auth-me cache lists it (uuid + name). */
type CompanyRow = { readonly uuid: string; readonly name?: string | null };

/**
 * What a background task — an export, an accounting sync — remembers about its
 * companies (`BackgroundTask.meta`, persisted).
 */
export interface JobCompanies {
  /** Canonical (sorted, lower-case) uuids — the `X-Company-IDs` the job was created with. */
  companyIds: string[];
  /** Their names, in the same order — the task card's "Companies:" line. */
  companyNames: string[];
}

/**
 * The companies a job started now covers, as its task records them. The
 * job outlives the page and the selection (the card is global, persisted in
 * localStorage), so its follow-up requests carry THESE companies rather than
 * whatever `?company=` says later — a narrowed picker would otherwise 404 the
 * status checks of a running job. Under `all` that is the accessible list, not
 * the word "all": an explicit list stays stable if access later grows.
 * `null` when the list is not known yet (`all` with an empty auth-me cache) —
 * the task then follows the URL selection, as before.
 */
export const jobCompanies = (
  selection: CompanySelection,
  accessible: readonly CompanyRow[] | undefined,
): JobCompanies | null => {
  const ids =
    selection.kind === "companies" ? [...selection.ids] : (accessible ?? []).map((c) => c.uuid);
  const canonical = companySelection(ids);
  if (canonical.kind !== "companies") return null;
  const byId = new Map((accessible ?? []).map((c) => [c.uuid.toLowerCase(), c]));
  return {
    companyIds: [...canonical.ids],
    companyNames: canonical.ids.map((id) => byId.get(id)?.name?.trim() || id),
  };
};

/**
 * The selection a task's follow-up requests carry: its recorded companies, or
 * `null` for a task that recorded none (it follows the URL).
 */
export const jobSelection = (
  meta: Record<string, unknown> | undefined,
): CompanySelection | null => {
  const ids = meta?.companyIds;
  if (!Array.isArray(ids)) return null;
  const selection = companySelection(ids.filter((id): id is string => typeof id === "string"));
  return selection.kind === "companies" ? selection : null;
};
