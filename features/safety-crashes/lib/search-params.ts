import { buildUrlWithParam } from "@/shared/hooks/use-url-param";

/** The DER page deep link's query param (`/safety/crashes/{uuid}?acknowledge_page={page_uuid}`). */
export const ACKNOWLEDGE_PAGE_PARAM = "acknowledge_page";

/** `pathname` with `key` dropped from the query and every other param kept — the shared builder. */
export const hrefWithoutParam = (pathname: string, search: string, key: string): string =>
  buildUrlWithParam(pathname, search, key, null);

/** "Open a claim" from a crash (backend answer 9): the add-claim page sends `?crash=` as `crash_uuid`. */
export const OPEN_CLAIM_CRASH_PARAM = "crash";

export const openClaimHref = (crashUuid: string): string =>
  `/safety/claims/new?${OPEN_CLAIM_CRASH_PARAM}=${encodeURIComponent(crashUuid)}`;

/** The board's table tab (`?view=register`); no param is "All crashes". */
export const CRASHES_VIEW_PARAM = "view";

export type CrashesView = "crashes" | "register";

export const CRASHES_VIEW_LABELS: Record<CrashesView, string> = {
  crashes: "All crashes",
  register: "Accident register",
};

/** The tab a `?view=` value opens — anything unknown is "All crashes". */
export const crashesViewFromParam = (value: string | null | undefined): CrashesView =>
  value === "register" ? "register" : "crashes";
