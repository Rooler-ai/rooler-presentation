import { isUuid } from "@/shared/lib/uuid";
import type { AccessibleCompanies, CompanySelection } from "./company-selection";

/**
 * The create-only hint `?target_company=<uuid>`: which company a form should
 * preselect. A separate param because `?company=` IS the selection — writing
 * `?company=<one>` to carry a create target would narrow the user's whole
 * page. `scopedHref` appends only `company`, so this hint never follows the
 * user to an unrelated form.
 */
export const TARGET_COMPANY_PARAM = "target_company";

/** The id a create form sends: `""` and `null` both mean "not chosen". */
const normalizeId = (value: string | null | undefined): string | null => {
  const trimmed = value?.trim().toLowerCase() ?? "";
  return trimmed === "" ? null : trimmed;
};

/**
 * Whether `uuid` is one of the companies the page is scoped to: a member of
 * the selected list, or — under `all` — of the accessible companies once they
 * are known. An unknown accessible list (`undefined`) validates nothing.
 */
export const isInSelection = (
  uuid: string,
  selection: CompanySelection,
  accessible: AccessibleCompanies | undefined,
): boolean => {
  const id = uuid.toLowerCase();
  if (selection.kind === "companies") return selection.ids.some((x) => x.toLowerCase() === id);
  return accessible?.some((company) => company.uuid.toLowerCase() === id) ?? false;
};

export interface TargetCompanyInput {
  /** The form's own pick (the company field's value); `""` / `null` = none yet. */
  picked?: string | null;
  /** The raw `?target_company=` value, `null` when absent. */
  targetParam: string | null;
  /** The page's sanitized company selection (`useCompanySelection()`). */
  selection: CompanySelection;
  /** The accessible companies, `undefined` while the auth-me cache is empty. */
  accessible: AccessibleCompanies | undefined;
  /** `useSingleCompanyId()` — the one selected company, or the only one of a one-company org. */
  singleCompanyId: string | null;
}

/**
 * The company a create targets, in order: the form's pick, then the
 * `?target_company=` hint (only when it names a company of the current
 * selection — a stale or foreign hint is ignored, never a 403), then the one
 * company the page is scoped to. `null` = the form must ask. Pure core of
 * `useTargetCompanyUuid`.
 */
export const resolveTargetCompanyUuid = ({
  picked,
  targetParam,
  selection,
  accessible,
  singleCompanyId,
}: TargetCompanyInput): string | null => {
  const pick = normalizeId(picked);
  if (pick) return pick;
  const hint = normalizeId(targetParam);
  if (hint && isUuid(hint) && isInSelection(hint, selection, accessible)) return hint;
  return singleCompanyId;
};

/**
 * The `company_uuid` a write carries, or `undefined` to leave it out. The
 * backend defaults a create to the one selected company and REQUIRES the
 * field only under several, so the id is sent only when it is not that one
 * company (M7 rule: send under several, omit under one). A value that is not
 * a uuid never reaches a payload: a `ScopeKey` (`<orgUuid>|a,b`) or junk is
 * a programming error — thrown outside production, dropped in it.
 */
export const companyUuidToSend = (
  companyUuid: string | null | undefined,
  singleCompanyId: string | null,
): string | undefined => {
  const id = normalizeId(companyUuid);
  if (!id) return undefined;
  if (!isUuid(id)) {
    if (process.env.NODE_ENV !== "production") {
      throw new Error(`companyUuidToSend: "${id}" is not a company uuid (a scope key?)`);
    }
    return undefined;
  }
  if (singleCompanyId && id === singleCompanyId.toLowerCase()) return undefined;
  return id;
};

/**
 * `body` plus `company_uuid` when the write needs one (`companyUuidToSend`).
 * The same object comes back when nothing is added, so a memoised body keeps
 * its identity.
 */
export const withCompanyUuid = <T extends object>(
  body: T,
  companyUuid: string | null | undefined,
  singleCompanyId: string | null,
): T & { company_uuid?: string } => {
  const id = companyUuidToSend(companyUuid, singleCompanyId);
  return id === undefined ? body : { ...body, company_uuid: id };
};

/** `{ company_uuid }` for a GET / DELETE query (or multipart), `{}` when the write needs none. */
export const companyUuidParams = (
  companyUuid: string | null | undefined,
  singleCompanyId: string | null,
): { company_uuid?: string } => {
  const id = companyUuidToSend(companyUuid, singleCompanyId);
  return id === undefined ? {} : { company_uuid: id };
};
