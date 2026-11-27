import {
  ALL_COMPANIES,
  COMPANY_PARAM,
  parseCompanySelection,
  serializeCompanySelection,
  type CompanySelection,
} from "./company-selection";

/** Next's `searchParams` page prop (awaited) or plain search params. */
export type ServerSearchParams =
  Record<string, string | string[] | undefined> | URLSearchParams | null | undefined;

const splitPath = (path: string) => {
  const hashAt = path.indexOf("#");
  const hash = hashAt === -1 ? "" : path.slice(hashAt);
  const beforeHash = hashAt === -1 ? path : path.slice(0, hashAt);
  const queryAt = beforeHash.indexOf("?");
  const pathname = queryAt === -1 ? beforeHash : beforeHash.slice(0, queryAt);
  const query = queryAt === -1 ? "" : beforeHash.slice(queryAt + 1);
  return { pathname, query, hash };
};

/**
 * `/${orgSlug}${path}` carrying the selection: the path's own query and hash
 * are kept verbatim and `company=` is appended (omitted for `all`). A
 * `company` already in `path` wins — that is how a link deliberately targets
 * one company. `path` is app-relative (`/loads/1?tab=x`, a missing leading
 * slash is tolerated).
 */
export const scopedHref = (
  orgSlug: string,
  path: string,
  selection: CompanySelection = ALL_COMPANIES,
): string => {
  const { pathname, query, hash } = splitPath(path);
  const normalized =
    pathname === "" || pathname === "/" ? "" : pathname.startsWith("/") ? pathname : `/${pathname}`;

  // String concat, not URLSearchParams.toString(): that would re-encode the
  // caller's query and turn the comma separator into `%2C`.
  let search = query;
  const company = serializeCompanySelection(selection);
  if (company && !new URLSearchParams(query).has(COMPANY_PARAM)) {
    search = search ? `${search}&${COMPANY_PARAM}=${company}` : `${COMPANY_PARAM}=${company}`;
  }

  return `/${encodeURIComponent(orgSlug)}${normalized}${search ? `?${search}` : ""}${hash}`;
};

const toUrlSearchParams = (searchParams: ServerSearchParams): URLSearchParams => {
  if (!searchParams) return new URLSearchParams();
  if (searchParams instanceof URLSearchParams) return searchParams;
  const params = new URLSearchParams();
  const value = searchParams[COMPANY_PARAM];
  for (const v of Array.isArray(value) ? value : value === undefined ? [] : [value]) {
    params.append(COMPANY_PARAM, v);
  }
  return params;
};

/** `scopedHref` for RSC redirects, which have the page's `searchParams` rather than a parsed selection. */
export const scopedHrefServer = (
  orgSlug: string,
  path: string,
  searchParams: ServerSearchParams,
): string => scopedHref(orgSlug, path, parseCompanySelection(toUrlSearchParams(searchParams)));
