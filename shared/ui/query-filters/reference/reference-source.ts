import { customInstance } from "@/shared/api/custom-instance";
import { titleCase } from "@/shared/lib/format";
import { breadcrumb, httpStatusOf } from "@/shared/lib/monitoring";
import type { RefConfig, ScopedRefConfig } from "../model/types";

/** One pickable related entity: stored `value` (uuid) + displayed `label`. */
export interface ReferenceOption {
  value: string;
  label: string;
}

/**
 * Map one item into an option, defensively: a non-object or missing/non-string
 * `value_key` is skipped (`null`); a missing label falls back to the uuid. So the
 * UI degrades to the id — never crashes — if the backend shape drifts.
 */
function toOption(item: unknown, ref: RefConfig): ReferenceOption | null {
  if (!item || typeof item !== "object") return null;
  const record = item as Record<string, unknown>;
  const value = record[ref.value_key];
  if (typeof value !== "string" || value === "") return null;
  const rawLabel = record[ref.label_key];
  const label = typeof rawLabel === "string" && rawLabel.trim() ? rawLabel : value;
  // A role's name is its key (`owner_operator`); every table shows it in title
  // case, and so does the picker and its chip.
  return { value, label: ref.entity === ROLES_ENTITY ? titleCase(label) : label };
}

/** `ref.entity` of the roles picker (`/core/filter-options/roles`). */
const ROLES_ENTITY = "roles";

const isOption = (option: ReferenceOption | null): option is ReferenceOption => option !== null;

/**
 * A picker's list endpoint answers in one of two shapes, and which one it is
 * decides how much work is ours.
 *
 * Most return the querykit envelope (`{items, meta}`) and honour `?search=` —
 * the server has already narrowed and paged the list. A few return the bare
 * collection instead (`/hr/pipeline/stages`, `/hr/pipeline/sources`,
 * `/voice/assistants`): those declare no query parameters at all, so they hand
 * back everything and the filtering is left to us.
 *
 * Reading `isBareList` off the response rather than a hard-coded endpoint list
 * means a backend that later moves one of them onto the envelope stops being
 * filtered twice, with nothing here to update.
 */
function readList(data: unknown): { items: unknown[]; isBareList: boolean } {
  if (Array.isArray(data)) return { items: data, isBareList: true };
  const items = (data as { items?: unknown } | null | undefined)?.items;
  return { items: Array.isArray(items) ? items : [], isBareList: false };
}

/** One page of options and whether the endpoint has another behind it. */
export interface ReferencePage {
  options: ReferenceOption[];
  hasNext: boolean;
}

/** How many rows a picker asks for at a time. */
export const REFERENCE_PAGE_SIZE = 20;

/** GET one page of the list endpoint, mapped to options. */
async function fetchList(ref: RefConfig, query: string, page: number, limit: number) {
  const data = await customInstance<unknown>({
    url: ref.search_endpoint,
    method: "GET",
    // Harmless on the bare-list endpoints: unknown query params are ignored.
    // `ref.params` is the host's scope (see `scopeReferenceField`) — without it
    // a picker over a mixed table offers every kind of row.
    params: { search: query || undefined, page, limit, ...(ref as ScopedRefConfig).params },
  });
  const { items, isBareList } = readList(data);
  const meta = (data as { meta?: { has_next?: unknown } } | null | undefined)?.meta;
  // The envelope says so itself; a server that forgot `has_next` is read from
  // the page being full. A bare list has no pages to begin with.
  const hasNext = isBareList
    ? false
    : typeof meta?.has_next === "boolean"
      ? meta.has_next
      : items.length >= limit;
  return {
    options: items.map((item) => toOption(item, ref)).filter(isOption),
    isBareList,
    hasNext,
  };
}

/** How much of a listing to pull when resolving ids the detail route could not. */
const LIST_FALLBACK_LIMIT = 200;

/** Fetch one entity by its REST detail endpoint (`<search_endpoint>/<id>`); `null` on failure. */
async function fetchById(ref: RefConfig, id: string): Promise<ReferenceOption | null> {
  try {
    const data = await customInstance<unknown>({
      url: `${ref.search_endpoint}/${id}`,
      method: "GET",
    });
    return toOption(data, ref);
  } catch (error) {
    // Expected for endpoints without a detail route (404/405) — the list
    // fallback below resolves the id; the interceptor reported anything else.
    breadcrumb("query-filters", "reference detail lookup failed — trying the list", {
      status: httpStatusOf(error),
    });
    return null;
  }
}

/**
 * One page of the related entity by free text (the user types a name): the
 * server's page as it comes, with its own word on whether a next one exists.
 * A bare-list endpoint hands back everything, so the narrowing (on the label,
 * the only thing the user sees to type against) and the paging happen here.
 */
export async function searchEntities(
  ref: RefConfig,
  query: string,
  page = 1,
  limit = REFERENCE_PAGE_SIZE,
): Promise<ReferencePage> {
  const { options, isBareList, hasNext } = await fetchList(ref, query, page, limit);
  if (!isBareList) return { options, hasNext };
  const needle = query.trim().toLowerCase();
  const matched = needle
    ? options.filter((option) => option.label.toLowerCase().includes(needle))
    : options;
  const start = (page - 1) * limit;
  return { options: matched.slice(start, start + limit), hasNext: matched.length > start + limit };
}

/**
 * Resolve uuids → options for a chip whose filter was hydrated from a shared
 * `?filters=` URL (a cold start where the picker was never opened, so no label
 * was seeded). Fetches each id via its REST detail endpoint.
 *
 * Only this cold-start path costs a request — in the normal flow the label comes
 * for free from the picker's search results (see `useSeedEntityLabel`). N is the
 * number of selected values (usually 1–2), and results are cached, so per-id
 * detail requests are fine; no batching needed.
 *
 * Several picker endpoints have no detail route at all (`/hr/pipeline/stages`
 * and `/hr/pipeline/sources` expose only PATCH and DELETE on `/{uuid}`), so a
 * failed lookup falls back to the list — one request, however many ids are
 * still unresolved. Those endpoints return their whole collection anyway, which
 * is why matching an id in it is enough.
 */
export async function resolveEntities(ref: RefConfig, ids: string[]): Promise<ReferenceOption[]> {
  if (ids.length === 0) return [];

  const settled = await Promise.all(ids.map((id) => fetchById(ref, id)));
  const found = settled.filter(isOption);
  if (found.length === ids.length) return found;

  const byId = new Map(found.map((option) => [option.value, option]));
  try {
    const { options } = await fetchList(ref, "", 1, LIST_FALLBACK_LIMIT);
    for (const option of options) if (!byId.has(option.value)) byId.set(option.value, option);
  } catch (error) {
    // Leave the ids unresolved — the chip shows its placeholder, not a crash.
    breadcrumb(
      "query-filters",
      "reference list fallback failed — ids stay unresolved",
      { status: httpStatusOf(error) },
      "warning",
    );
  }
  return ids
    .map((id) => byId.get(id))
    .filter((option): option is ReferenceOption => Boolean(option));
}

/** An accessible company as the auth-me cache holds it (`MeCompany`), structurally. */
export interface LocalCompany {
  readonly uuid: string;
  readonly name?: string | null;
}

const companyOption = (company: LocalCompany): ReferenceOption => ({
  value: company.uuid,
  label: company.name?.trim() || company.uuid,
});

/**
 * Options of a company field (`isCompanyRef`), from the accessible companies
 * — no request: they are already in the auth-me cache, in its order.
 * `selected` (the `?company=` ids, `null` = all) keeps only the selection's
 * companies: the filter narrows INSIDE the selection, so a company outside it
 * would be a filter that always matches nothing.
 */
export function searchLocalCompanies(
  companies: readonly LocalCompany[] | undefined,
  query: string,
  limit = 20,
  selected: readonly string[] | null = null,
): ReferenceOption[] {
  const needle = query.trim().toLowerCase();
  const inSelection = selected ? new Set(selected.map((id) => id.toLowerCase())) : null;
  const options = (companies ?? [])
    .filter((company) => !inSelection || inSelection.has(company.uuid.toLowerCase()))
    .map(companyOption);
  const matched = needle
    ? options.filter((option) => option.label.toLowerCase().includes(needle))
    : options;
  return matched.slice(0, limit);
}

/**
 * Chip labels of a company field — also a shared URL's cold start, with no
 * request. An id the user cannot access (stale link) stays unresolved.
 */
export function resolveLocalCompanies(
  companies: readonly LocalCompany[] | undefined,
  ids: readonly string[],
): ReferenceOption[] {
  const byId = new Map((companies ?? []).map((company) => [company.uuid.toLowerCase(), company]));
  return ids.flatMap((id) => {
    const company = byId.get(id.toLowerCase());
    return company ? [{ ...companyOption(company), value: id }] : [];
  });
}
