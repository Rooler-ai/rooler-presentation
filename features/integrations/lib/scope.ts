import type { ConnectionRead, ProviderRead } from "../api/integrations-requests";
import type { OwnerScope } from "../model/types";

const availabilityOf = (provider: Pick<ProviderRead, "availability_scope">): string =>
  (provider.availability_scope ?? "both").toLowerCase();

/** The organization and company scopes are the shared side; `user` is the personal one. */
export const isSharedScope = (scope: OwnerScope): boolean => scope !== "user";

/**
 * Reconcile the requested scope (the page's, or the company page's "Whole
 * organization / This company" toggle) with the provider's declared
 * `availability_scope`. A provider may pin itself to one scope — Google
 * Calendar is user-only, a carrier-owned account company-only — and then the
 * request is a suggestion, not the truth.
 *
 * Values: "organization" | "company" | "user" | "both".
 */
export const resolveScope = (
  provider: Pick<ProviderRead, "availability_scope">,
  requested: OwnerScope,
): OwnerScope => {
  const availability = availabilityOf(provider);
  if (availability === "organization" || availability === "company" || availability === "user") {
    return availability;
  }
  return requested;
};

/** True when the provider does not offer every scope. */
export const isScopePinned = (provider: Pick<ProviderRead, "availability_scope">): boolean => {
  const a = availabilityOf(provider);
  return a === "organization" || a === "company" || a === "user";
};

/** Short human label for the scope a provider is pinned to, if any. */
export const pinnedScopeLabel = (
  provider: Pick<ProviderRead, "availability_scope">,
): string | null => {
  const a = availabilityOf(provider);
  if (a === "organization") return "Organization only";
  if (a === "company") return "Company only";
  if (a === "user") return "Personal only";
  return null;
};

/**
 * Whether the provider belongs on this page's catalog: the personal page
 * offers what can be connected for the user, the company page what can be
 * shared — a company-only provider stays offered while the toggle says "Whole
 * organization" (it then connects for one company, as `resolveScope` says).
 */
export const isAvailableInScope = (
  provider: Pick<ProviderRead, "availability_scope">,
  scope: OwnerScope,
): boolean => isSharedScope(resolveScope(provider, scope)) === isSharedScope(scope);

/**
 * Whether a connection row is listed on a page: the company page lists the
 * organization's rows and the selected companies' (`GET
 * /integrations/connections` with no scope returns exactly those plus the
 * caller's own), the personal page the caller's own.
 */
export const isListedInScope = (
  connection: Pick<ConnectionRead, "owner_scope">,
  pageScope: OwnerScope,
): boolean => isSharedScope(connectionScope(connection)) === isSharedScope(pageScope);

/**
 * The DTO types `owner_scope` as a plain string: a value this client does not
 * know is shared, never personal (the `integration:*` family gates it).
 */
export const connectionScope = (connection: Pick<ConnectionRead, "owner_scope">): OwnerScope => {
  const scope = connection.owner_scope?.toLowerCase();
  if (scope === "user") return "user";
  if (scope === "company") return "company";
  return "organization";
};

/**
 * Who a connection is for, in words — on the default all-companies view this
 * is what tells two companies' factoring rows apart: "Organization",
 * "Company · <name>" (just "Company" when the block is missing), "Personal".
 */
export const connectionScopeLabel = (
  connection: Pick<ConnectionRead, "owner_scope" | "company">,
): string => {
  const scope = connectionScope(connection);
  if (scope === "user") return "Personal";
  if (scope === "organization") return "Organization";
  const name = connection.company?.name?.trim();
  return name ? `Company · ${name}` : "Company";
};

/**
 * Does a connect into `scope` still need the user to name a company? Only a
 * COMPANY connection belongs to one company, and only when the page is not
 * already scoped to one: `targetCompanyUuid` is `useTargetCompanyUuid()` —
 * the single selected company (or the `?target_company=` hint), `null` under
 * several. The backend answers the missing field with a 422 "pass
 * company_uuid"; asking first is what keeps that off the screen.
 */
export const companyPickRequired = (scope: OwnerScope, targetCompanyUuid: string | null): boolean =>
  scope === "company" && targetCompanyUuid === null;
