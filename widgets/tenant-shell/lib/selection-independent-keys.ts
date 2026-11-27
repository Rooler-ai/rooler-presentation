import type { QueryKey } from "@tanstack/react-query";

// Deep import: the `entities/user` barrel pulls `next/server` through the auth hooks.
import { USER_SETTINGS_QUERY_KEY } from "@/entities/user/model/user-settings";
import { AUTH_ME_QUERY_KEY } from "@/shared/auth/auth-query-key";

/**
 * The reviewed allow-list of query-key prefixes that carry NO scope segment,
 * because the backend's answer does not depend on `X-Company-IDs` — or the
 * request never reaches it. Every other key starts with `useScopeKey()`'s
 * value (`createQueryKeys`, every factory member, every inline `queryKey`);
 * `scoped-factories.test.ts` fails on a scope-less key that is not listed
 * here, so an exception is explicit, in one file, and reviewed — a
 * selection-dependent key listed here would serve one company's rows under
 * another selection until `gcTime`.
 */
export const SELECTION_INDEPENDENT_KEY_PREFIXES: readonly (readonly string[])[] = [
  // `/auth/me/context` — the accessible companies, never the selection (doc 12 §1.5).
  AUTH_ME_QUERY_KEY,
  // `/core/user-settings` — the person's own row.
  USER_SETTINGS_QUERY_KEY,
  // `/auth/me/organizations` — the org switcher's list (`AUTH_ORGANIZATIONS_QUERY_KEY` in
  // `entities/user/model/use-organizations.ts`; spelled out here so this file stays clear of
  // the auth hooks' imports).
  ["auth", "organizations"],
  // Public referral landing / apply pages: unauthenticated, keyed by code.
  ["referral-public"],
  // Public hiring pages (`/hiring/<purpose>/{token}` — consents, application, PEV…):
  // unauthenticated, keyed by the link token; the request carries no company header.
  ["hiring-public"],
  // The officer's public binder page (`/binder/{code}`) and the insurer's unit-notice page
  // (`/insurance/unit-notice/{token}`): unauthenticated, keyed by the code / token.
  ["binder-public"],
  ["insurance-public"],
  // The driver's public PTI link (`/pti/{token}`): unauthenticated, keyed by the link token.
  ["fleet-pti-public"],
  // `/imports/{kind}/schema` — the expected columns of an import kind, static per kind.
  ["imports", "schema"],
  // `/{entity}/query-config` — the endpoint's filter metadata, static per entity.
  ["query-config"],
  // Mapbox geocoding and directions: external, keyed by the address / the leg.
  ["geocoded-address"],
  ["reverse-geocoded-address"],
  ["driving-route-leg"],
  ["loads", "trip-route-leg"],
  // PostHog Support (`features/support-chat`): tickets belong to the browser's support
  // session id, which the key carries; the service knows nothing of `?company=`. Its
  // content (`GET /support/config`) is platform-wide and ignores `X-Company-IDs`.
  ["support-chat"],
];

/**
 * The subset that an ORGANIZATION change leaves in the cache too: `/auth/me/context`
 * is refetched (organization, role and companies differ), the rest is the person's.
 */
export const ORGANIZATION_INDEPENDENT_KEY_PREFIXES: readonly (readonly string[])[] = [
  USER_SETTINGS_QUERY_KEY,
  ["auth", "organizations"],
];

/**
 * Factories keyed by the ORGANIZATION uuid instead of the scope key — the
 * backend's answer is per organization and the same under every `?company=`
 * (billing: one Stripe customer per organization; the Rooler bot link follows
 * the user; mail security is organization-level). Their members take `orgUuid`
 * first and put it right after the
 * slice name; an organization change sweeps them like any scoped key.
 */
export const ORGANIZATION_KEYED_PREFIXES: readonly (readonly string[])[] = [
  ["billing"],
  ["telegram-bot"],
  // Mail security is organization-level: the policy, lists, verdict log, stats and
  // advisories are the same under every `?company=` (`entities/mail-security`).
  ["mail-security"],
  // An organization's own announcements (authoring, BAC-525): the backend takes the
  // organization from the token and ignores `X-Company-IDs` (`features/announcement-authoring`).
  ["announcement-authoring"],
];

const startsWith = (key: QueryKey, prefix: readonly string[]): boolean =>
  prefix.length <= key.length && prefix.every((segment, index) => key[index] === segment);

/** Is this key allowed without a scope segment (see the list above)? */
export const isSelectionIndependentKey = (key: QueryKey): boolean =>
  SELECTION_INDEPENDENT_KEY_PREFIXES.some((prefix) => startsWith(key, prefix));

/** Does this key survive an organization change (the tenant shell's backstop sweep)? */
export const isOrganizationIndependentKey = (key: QueryKey): boolean =>
  ORGANIZATION_INDEPENDENT_KEY_PREFIXES.some((prefix) => startsWith(key, prefix));

/** Is this key one of the organization-keyed factories' (see the list above)? */
export const isOrganizationKeyedKey = (key: QueryKey): boolean =>
  ORGANIZATION_KEYED_PREFIXES.some((prefix) => startsWith(key, prefix));
