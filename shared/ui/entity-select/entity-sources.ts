/**
 * Per-entity data sources for the universal `EntitySelect`.
 *
 * Plain async functions (NOT hooks) calling the generated list/get endpoints, so
 * one generic query inside `EntitySelect` can dispatch by `entityType` without
 * violating the rules of hooks or coupling features. Value is always the
 * entity's `uuid`; label is its human name.
 *
 * Company-owned rows carry `company` on the option; `EntitySelect` turns it
 * into a secondary line when the selection spans several companies. The
 * `company` source is the one form-level company picker: it lists the
 * auth-me companies from the query cache, with no request of its own.
 */
import {
  accountingArBatchesGetBatch,
  accountingArBatchesListBatches,
} from "@/shared/api/generated/accounting-—-ar-batches/accounting-—-ar-batches";
import { assetTypesListCompanyAssetTypes } from "@/shared/api/generated/asset-types/asset-types";
import type {
  CompanySummary,
  MeOrgContextResponse,
  SettingsCompanySitesListSitesRoleItem,
} from "@/shared/api/generated/models";
import { queryClient } from "@/shared/api/query-client";
import { AUTH_ME_QUERY_KEY } from "@/shared/auth/auth-query-key";
import { companySelection } from "@/shared/tenancy/company-selection";
import { accessibleCompaniesFromMe } from "@/shared/tenancy/me-companies";
import { scopeHeader } from "@/shared/tenancy/scope-header";
import {
  settingsCompanySitesGetSite,
  settingsCompanySitesListSites,
} from "@/shared/api/generated/settings-—-company-sites/settings-—-company-sites";
import { isPoolAsset, type CompanyAssignable } from "@/shared/lib/pool-asset";
import { brokersGetBroker, brokersGetBrokers } from "@/shared/api/generated/brokers/brokers";
import { contactsGetContact, contactsListContacts } from "@/shared/api/generated/contacts/contacts";
import {
  departmentsGetCompanyDepartment,
  departmentsListCompanyDepartments,
} from "@/shared/api/generated/departments/departments";
import {
  dispatchersGetDispatcherRoute,
  dispatchersListDispatchersRoute,
} from "@/shared/api/generated/dispatchers/dispatchers";
import { driversGetDriver, driversListDrivers } from "@/shared/api/generated/drivers/drivers";
import {
  hrCandidatesGetCompanyCandidate,
  hrCandidatesListCompanyCandidates,
} from "@/shared/api/generated/hr-candidates/hr-candidates";
import { isDriverRow } from "@/shared/lib/driver-list-rows";
import { loadsGetLoad, loadsGetLoads } from "@/shared/api/generated/loads/loads";
import { placesGetPlace, placesGetPlaces } from "@/shared/api/generated/places/places";
import { procedureCategoriesListProcedureCategories } from "@/shared/api/generated/procedure-categories/procedure-categories";
import { proceduresListCompanyProcedures } from "@/shared/api/generated/procedures/procedures";
import { teamsGetTeam, teamsListTeams } from "@/shared/api/generated/teams/teams";
import { trailersGetTrailer, trailersListTrailers } from "@/shared/api/generated/trailers/trailers";
import { trucksGetTruck, trucksListTrucks } from "@/shared/api/generated/trucks/trucks";
import { usersGetUser, usersGetUsers } from "@/shared/api/generated/users/users";
import { vendorsGetSingleVendor, vendorsGetVendors } from "@/shared/api/generated/vendors/vendors";
import {
  workOrdersGetWorkOrder,
  workOrdersListWorkOrders,
} from "@/shared/api/generated/work-orders/work-orders";
import {
  accountingFinancialTypesGet,
  accountingFinancialTypesList,
} from "@/shared/api/generated/accounting-financial-types/accounting-financial-types";

import { companyOptions, UNASSIGNED_POOL_LABEL, type CompanyOptionRow } from "./company-options";
import type { EntityOption } from "./entity-option";

export type EntityType =
  | "vendor"
  | "truck"
  | "trailer"
  | "driver"
  | "load"
  | "ar_batch"
  | "broker"
  | "place"
  | "dispatcher"
  | "contact_person"
  | "contact_org"
  | "user"
  | "procedure"
  | "procedure_category"
  | "work_order"
  | "financial_type"
  | "department"
  | "team"
  | "asset_type"
  | "company"
  | "candidate"
  | "site";

export type { EntityOption } from "./entity-option";

export interface EntitySourcePage {
  options: EntityOption[];
  hasNext: boolean;
}

/**
 * Extra per-instance filters forwarded from `EntitySelect` (e.g. category
 * scope). The unit sources (`truck`, `trailer`, `driver`) read:
 * - `companyUuid` — list only that company's units (`company.uuid $eq`). A
 *   company-owned write naming a unit not CURRENTLY at that company — pool or
 *   another company — is a 400 (ADR 0007), so a form passes the row's /
 *   target company and never offers what the save would refuse.
 * - `allowPool` — keep pool units pickable (an Assign flow); otherwise a pool
 *   row stays listed but disabled, saying why.
 * - `allowUnavailable` / `requireActiveContract` / `showHeld` — see the sources.
 *
 * The other company-owned sources (`load`, `work_order`, `procedure`,
 * `procedure_category`, `asset_type`, `financial_type`) read `companyUuid` too:
 * their list is requested under that one company's scope header, so the
 * backend's own selection rule applies (financial types keep the global
 * system ones). `user` keeps members with access to it (or to any of
 * `companyUuids`); `team` reads
 * `companyUuids` (teams covering any of them), `dispatcher` too (members
 * reaching any of them). Org-owned sources (vendors,
 * brokers, places, contacts, departments) ignore it.
 *
 * The `site` source (company sites, `/settings/sites`) reads `role` — one
 * `SiteRole` or several (sites with ANY of them, sent as repeated `role`
 * query params) — and `active` (default `true`; `null` lists inactive ones
 * too), plus `companyUuid` (that one company's sites, under its scope header).
 *
 * The `company` source reads `only` (keep these company uuids — pass
 * `useSelectedCompanyUuids()` to offer the current selection) and `exclude`
 * (drop these — the asset's current company on Transfer).
 */
export type EntitySourceParams = Record<string, unknown> & {
  companyUuid?: string | null;
  companyUuids?: readonly string[] | null;
  allowPool?: boolean;
  allowUnavailable?: boolean;
  only?: readonly string[] | null;
  exclude?: readonly string[] | null;
  role?: SettingsCompanySitesListSitesRoleItem | readonly SettingsCompanySitesListSitesRoleItem[];
  active?: boolean | null;
};

export interface EntitySource {
  searchPlaceholder: string;
  emptyMessage: string;
  addButtonLabel: string;
  /** One page of options for the given search + 1-based page number (+ optional filters). */
  list: (
    search: string | undefined,
    page: number,
    params?: EntitySourceParams,
  ) => Promise<EntitySourcePage>;
  /** Resolve a single entity's option (for the selected value's label). */
  resolve: (uuid: string) => Promise<EntityOption | null>;
}

const LIMIT = 20;

type DriverLike = {
  uuid: string;
  user?: { first_name?: string | null; last_name?: string | null; email?: string | null } | null;
  driver_contract_type?: string | null;
  has_active_contract?: boolean;
  employment_status?: string;
};

const driverLabel = (d: DriverLike): string => {
  const name = [d.user?.first_name, d.user?.last_name].filter(Boolean).join(" ").trim();
  return name || d.user?.email || d.uuid;
};

const hasActiveContract = (d: DriverLike): boolean =>
  d.has_active_contract ?? d.employment_status === "active";

/** `DispatcherRead` is a member projection: `uuid` is the USER uuid, `role` the one org role. */
type DispatcherLike = {
  uuid: string;
  full_name?: string | null;
  user?: { first_name?: string | null; last_name?: string | null; email?: string | null } | null;
  role?: { name: string } | null;
};

const dispatcherLabel = (d: DispatcherLike): string => {
  const name =
    d.full_name?.trim() || [d.user?.first_name, d.user?.last_name].filter(Boolean).join(" ").trim();
  return name || d.user?.email || d.uuid;
};

type ContactLike = {
  uuid: string;
  kind?: "person" | "org";
  name?: string;
  first_name?: string | null;
  last_name?: string | null;
  company_name?: string | null;
};

const contactLabel = (c: ContactLike): string => {
  if (c.kind === "org") return c.name || c.uuid;
  const name = [c.first_name, c.last_name].filter(Boolean).join(" ").trim();
  return name || c.company_name || c.name || c.uuid;
};

type UserLike = {
  uuid: string;
  full_name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
};

const userLabel = (u: UserLike): string => {
  const name = u.full_name?.trim() || [u.first_name, u.last_name].filter(Boolean).join(" ").trim();
  return name || u.email || u.uuid;
};

/**
 * An AR batch reads as its reference number, with who it went to underneath — two
 * batches to different factors can carry look-alike numbers.
 */
const arBatchOption = (b: {
  uuid: string;
  reference_number?: string | null;
  company_factor?: { name?: string | null } | null;
  load_count?: number;
  company?: CompanySummary | null;
}): EntityOption => ({
  value: b.uuid,
  company: b.company ?? null,
  label: b.reference_number || `Batch ${b.uuid.slice(0, 8)}`,
  hint: [b.company_factor?.name, b.load_count != null ? `${b.load_count} invoices` : null]
    .filter(Boolean)
    .join(" · "),
});

/**
 * Only batches that have gone out can hold invoices a payer is paying — a `pending`
 * batch's invoices are not billed yet. Mirrors the backend's `ArBatchStatus.payment_states()`.
 */
const AR_BATCH_PAYMENT_STATES_FILTER = JSON.stringify({
  status: { $in: ["posting", "posted", "paid"] },
});

const workOrderLabel = (w: { uuid: string; work_order_number?: string | null }): string =>
  w.work_order_number ? `WO #${w.work_order_number}` : `WO ${w.uuid.slice(0, 8)}`;

/**
 * A vehicle someone already holds stays in the list but cannot be picked — the
 * hint names its current holder so the operator knows who to take it from.
 * Teams can have several drivers on one truck; the first one answers "who".
 *
 * That gate belongs to pickers that *hand out* the vehicle. A picker that only
 * says which vehicle a record is about — an inspection, a work order, the truck
 * a fuel card rides in — passes
 * `params={{ allowUnavailable: true }}`: a truck being on the road is the
 * normal case there, not a reason to block it. The hint stays either way.
 * Driver-assignment pickers pass it too: the backend refuses a takeover with a
 * 409 that `useReassignConfirm` turns into a confirm, so the hint only informs.
 */
const vehicleAvailability = (
  vehicle: {
    is_available: boolean;
    assigned_drivers?: { name: string }[];
  },
  allowUnavailable = false,
): Pick<EntityOption, "disabled" | "hint"> => {
  if (vehicle.is_available) return {};
  const holder = vehicle.assigned_drivers?.[0]?.name;
  const hint = holder ? `Assigned to ${holder}` : "Unavailable";
  return allowUnavailable ? { hint } : { disabled: true, hint };
};

/** `filters` for the unit lists: the one company whose units may be named, or none. */
const companyFilter = (params?: EntitySourceParams): string | undefined => {
  const uuid = typeof params?.companyUuid === "string" ? params.companyUuid.trim() : "";
  return uuid ? JSON.stringify({ "company.uuid": { $eq: uuid } }) : undefined;
};

const companyUuidParam = (params?: EntitySourceParams): string => {
  const uuid = params?.companyUuid;
  return typeof uuid === "string" ? uuid.trim() : "";
};

/**
 * Request options for a company-scoped list: the one company's scope header
 * when the picker names one (the list then answers exactly as it would on that
 * company's page), else none — the page's selection header applies.
 */
const companyScope = (params?: EntitySourceParams) => {
  const uuid = companyUuidParam(params);
  return uuid ? { headers: scopeHeader(companySelection([uuid])) } : undefined;
};

/** `companyScope` for `params.companyUuids` (several companies: their union). */
const companiesScope = (params?: EntitySourceParams) => {
  const uuids = params?.companyUuids?.filter(Boolean) ?? [];
  return uuids.length > 0 ? { headers: scopeHeader(companySelection(uuids)) } : undefined;
};

const POOL_HINT = `${UNASSIGNED_POOL_LABEL} — assign to a company first`;

/**
 * A unit in the organization's pool belongs to no company, so no company-owned
 * write may name it (400). Listed, not pickable — the operator sees it exists
 * and where to go — unless the picker IS the assign flow (`allowPool`).
 * `null` for a company's own unit: the caller falls back to its other gates.
 */
const poolAvailability = (
  unit: CompanyAssignable,
  allowPool = false,
): Pick<EntityOption, "disabled" | "hint"> | null => {
  if (!isPoolAsset(unit)) return null;
  return allowPool ? { hint: UNASSIGNED_POOL_LABEL } : { disabled: true, hint: POOL_HINT };
};

/**
 * The accessible companies as the auth-me cache holds them — the same list
 * `useSingleCompanyId()` and `CompanyField` read. `undefined` while the cache
 * is empty (a preview, a test): the source answers `[]`, never throws.
 */
const cachedCompanies = (): readonly CompanyOptionRow[] | undefined =>
  accessibleCompaniesFromMe(
    queryClient.getQueryData<Pick<MeOrgContextResponse, "companies">>(AUTH_ME_QUERY_KEY),
  );

/** `params.role` as the list's repeatable `role` query param (none = every role). */
const siteRoles = (
  params?: EntitySourceParams,
): SettingsCompanySitesListSitesRoleItem[] | undefined => {
  const role = params?.role;
  if (!role) return undefined;
  const roles = (Array.isArray(role) ? role : [role]) as SettingsCompanySitesListSitesRoleItem[];
  return roles.length > 0 ? [...roles] : undefined;
};

export const ENTITY_SOURCES: Record<EntityType, EntitySource> = {
  /* Company sites (`/settings/sites`): yards, home terminals, shops, OSHA
     establishments, offices. The list is the selected companies' sites by name,
     unpaginated, so search filters client-side. `resolve` ignores the role /
     active filters so a value pointing at a since-changed site keeps its name. */
  site: {
    searchPlaceholder: "Search sites…",
    emptyMessage: "No sites found.",
    addButtonLabel: "New site",
    list: async (search, _page, params) => {
      const all = await settingsCompanySitesListSites(
        {
          role: siteRoles(params),
          active: params?.active === undefined ? true : (params.active ?? undefined),
        },
        companyScope(params),
      );
      const q = (search ?? "").toLowerCase().trim();
      const filtered = q
        ? all.filter((s) =>
            [s.name, s.city, s.state].filter(Boolean).join(" ").toLowerCase().includes(q),
          )
        : all;
      return {
        options: filtered.map((s) => ({
          value: s.uuid,
          label: s.name,
          hint: [s.city, s.state].filter(Boolean).join(", ") || undefined,
          company: s.company ?? null,
        })),
        hasNext: false,
      };
    },
    resolve: async (uuid) => {
      const s = await settingsCompanySitesGetSite(uuid);
      return { value: s.uuid, label: s.name, company: s.company ?? null };
    },
  },
  work_order: {
    searchPlaceholder: "Search work orders…",
    emptyMessage: "No work orders found.",
    addButtonLabel: "New work order",
    list: async (search, page, params) => {
      const res = await workOrdersListWorkOrders(
        { search: search || undefined, page, limit: LIMIT },
        companyScope(params),
      );
      return {
        options: (res.items ?? []).map((w) => ({
          value: w.uuid,
          label: workOrderLabel(w),
          company: w.company,
        })),
        hasNext: res.meta?.has_next ?? false,
      };
    },
    resolve: async (uuid) => {
      const w = await workOrdersGetWorkOrder(uuid);
      return { value: w.uuid, label: workOrderLabel(w), company: w.company };
    },
  },
  vendor: {
    searchPlaceholder: "Search vendors…",
    emptyMessage: "No vendors found.",
    addButtonLabel: "New vendor",
    list: async (search, page) => {
      const res = await vendorsGetVendors({ search: search || undefined, page, limit: LIMIT });
      return {
        options: (res.items ?? []).map((v) => ({ value: v.uuid, label: v.name })),
        hasNext: res.meta?.has_next ?? false,
      };
    },
    resolve: async (uuid) => {
      const v = await vendorsGetSingleVendor(uuid);
      return { value: v.uuid, label: v.name };
    },
  },
  truck: {
    searchPlaceholder: "Search trucks…",
    emptyMessage: "No trucks found.",
    addButtonLabel: "New truck",
    list: async (search, page, params) => {
      const res = await trucksListTrucks({
        search: search || undefined,
        page,
        limit: LIMIT,
        filters: companyFilter(params),
      });
      return {
        options: (res.items ?? []).map((t) => ({
          value: t.uuid,
          label: t.truck_number,
          company: t.company ?? null,
          ...(poolAvailability(t, Boolean(params?.allowPool)) ??
            vehicleAvailability(t, Boolean(params?.allowUnavailable))),
        })),
        hasNext: res.meta?.has_next ?? false,
      };
    },
    resolve: async (uuid) => {
      const t = await trucksGetTruck(uuid);
      return { value: t.uuid, label: t.truck_number, company: t.company ?? null };
    },
  },
  trailer: {
    searchPlaceholder: "Search trailers…",
    emptyMessage: "No trailers found.",
    addButtonLabel: "New trailer",
    list: async (search, page, params) => {
      const res = await trailersListTrailers({
        search: search || undefined,
        page,
        limit: LIMIT,
        filters: companyFilter(params),
      });
      return {
        options: (res.items ?? []).map((t) => ({
          value: t.uuid,
          label: t.trailer_number,
          company: t.company ?? null,
          ...(poolAvailability(t, Boolean(params?.allowPool)) ??
            vehicleAvailability(t, Boolean(params?.allowUnavailable))),
        })),
        hasNext: res.meta?.has_next ?? false,
      };
    },
    resolve: async (uuid) => {
      const t = await trailersGetTrailer(uuid);
      return { value: t.uuid, label: t.trailer_number, company: t.company ?? null };
    },
  },
  driver: {
    searchPlaceholder: "Search drivers…",
    emptyMessage: "No drivers found.",
    addButtonLabel: "New driver",
    /* Every driver option carries the live-board contract indicator (type
       pill / "No active contract" warning, tooltip on hover).
       `params.requireActiveContract` additionally makes no-contract drivers
       non-selectable (still listed, so the dispatcher sees WHY someone is
       unavailable). */
    list: async (search, page, params) => {
      const requireContract = Boolean(params?.requireActiveContract);
      /* `params.showHeld` ("truck" | "trailer") — driver pickers on a vehicle
         page: the hint names the unit the driver holds now. They stay
         pickable — leaving their own unit displaces nobody, and a real
         conflict (this vehicle held by someone else) is the backend's 409,
         confirmed through `useReassignConfirm`. */
      const showHeld = params?.showHeld;
      const allowPool = Boolean(params?.allowPool);
      const res = await driversListDrivers({
        search: search || undefined,
        page,
        limit: LIMIT,
        filters: companyFilter(params),
      });
      return {
        options: (res.items ?? []).filter(isDriverRow).map((d) => {
          const active = hasActiveContract(d);
          const held =
            showHeld === "truck"
              ? d.current_truck?.truck_number
              : showHeld === "trailer"
                ? d.current_trailer?.trailer_number
                : undefined;
          // A pool driver has no employer to work for: that gate comes first.
          const pool = poolAvailability(d, allowPool);
          return {
            value: d.uuid,
            label: driverLabel(d),
            company: d.company ?? null,
            contractType: d.driver_contract_type ?? null,
            hasActiveContract: active,
            disabled: Boolean(pool?.disabled) || (requireContract && !active),
            hint: pool?.hint ?? (held ? `On ${showHeld} ${held}` : undefined),
          };
        }),
        hasNext: res.meta?.has_next ?? false,
      };
    },
    resolve: async (uuid) => {
      const d = await driversGetDriver(uuid);
      return { value: d.uuid, label: driverLabel(d), company: d.company ?? null };
    },
  },
  load: {
    searchPlaceholder: "Search loads…",
    emptyMessage: "No loads found.",
    addButtonLabel: "New load",
    list: async (search, page, params) => {
      const res = await loadsGetLoads(
        { search: search || undefined, page, limit: LIMIT },
        companyScope(params),
      );
      return {
        options: (res.items ?? []).map((l) => ({
          value: l.uuid,
          label: l.load_number || l.uuid,
          company: l.company,
        })),
        hasNext: res.meta?.has_next ?? false,
      };
    },
    resolve: async (uuid) => {
      const l = await loadsGetLoad(uuid);
      return { value: l.uuid, label: l.load_number || l.uuid, company: l.company ?? null };
    },
  },
  ar_batch: {
    searchPlaceholder: "Search batches…",
    emptyMessage: "No batches found.",
    addButtonLabel: "New batch",
    list: async (search, page) => {
      const res = await accountingArBatchesListBatches({
        search: search || undefined,
        filters: AR_BATCH_PAYMENT_STATES_FILTER,
        sort: "created_at:desc",
        page,
        limit: LIMIT,
      });
      return {
        options: (res.items ?? []).map(arBatchOption),
        hasNext: res.meta?.has_next ?? false,
      };
    },
    resolve: async (uuid) => arBatchOption(await accountingArBatchesGetBatch(uuid)),
  },
  broker: {
    searchPlaceholder: "Search brokers…",
    emptyMessage: "No brokers found.",
    addButtonLabel: "New broker",
    list: async (search, page) => {
      const res = await brokersGetBrokers({ search: search || undefined, page, limit: LIMIT });
      return {
        options: (res.items ?? []).map((b) => ({ value: b.uuid, label: b.name })),
        hasNext: res.meta?.has_next ?? false,
      };
    },
    resolve: async (uuid) => {
      const b = await brokersGetBroker(uuid);
      return { value: b.uuid, label: b.name };
    },
  },
  /* Members whose role holds `trip:dispatch` and who reach ANY company of the
     current selection; the value is the member's USER uuid (what loads and
     drivers store as `dispatcher_uuid` / `current_dispatcher_uuid`). There is
     no create route — a dispatcher is made by inviting a member with a
     dispatching role, so the add label points there and must not promise a
     record. Search matches names only. */
  dispatcher: {
    searchPlaceholder: "Search by name…",
    emptyMessage: "No dispatching members found.",
    addButtonLabel: "Invite a member",
    // `params.companyUuids` (the row's company): dispatchers reaching it — the
    // list follows the scope header, so it is read under those companies.
    list: async (search, page, params) => {
      const res = await dispatchersListDispatchersRoute(
        { search: search || undefined, page, limit: LIMIT },
        companiesScope(params),
      );
      return {
        options: (res.items ?? []).map((d) => ({
          value: d.uuid,
          label: dispatcherLabel(d),
          hint: d.role?.name ?? undefined,
        })),
        hasNext: res.meta?.has_next ?? false,
      };
    },
    // Naming a saved value: a member who no longer dispatches for the selection
    // (role changed, access revoked) is still resolved rather than left a uuid.
    resolve: async (uuid) => {
      const d = await dispatchersGetDispatcherRoute(uuid, { include_deleted: true });
      return { value: d.uuid, label: dispatcherLabel(d), hint: d.role?.name ?? undefined };
    },
  },
  contact_person: {
    searchPlaceholder: "Search contacts…",
    emptyMessage: "No contacts found.",
    addButtonLabel: "New contact",
    list: async (search, page) => {
      const res = await contactsListContacts({
        kind: "person",
        search: search || undefined,
        page,
        limit: LIMIT,
      });
      return {
        options: (res.items ?? []).map((c) => ({ value: c.uuid, label: contactLabel(c) })),
        hasNext: (res.page ?? page) < (res.pages ?? 0),
      };
    },
    resolve: async (uuid) => {
      // 200 + null when the contact is gone — `resolve` may answer null too.
      const c = await contactsGetContact(uuid);
      return c ? { value: c.uuid, label: contactLabel(c) } : null;
    },
  },
  contact_org: {
    searchPlaceholder: "Search organizations…",
    emptyMessage: "No organizations found.",
    addButtonLabel: "New organization",
    list: async (search, page) => {
      const res = await contactsListContacts({
        kind: "org",
        search: search || undefined,
        page,
        limit: LIMIT,
      });
      return {
        options: (res.items ?? []).map((c) => ({ value: c.uuid, label: contactLabel(c) })),
        hasNext: (res.page ?? page) < (res.pages ?? 0),
      };
    },
    resolve: async (uuid) => {
      // 200 + null when the contact is gone — `resolve` may answer null too.
      const c = await contactsGetContact(uuid);
      return c ? { value: c.uuid, label: contactLabel(c) } : null;
    },
  },
  user: {
    searchPlaceholder: "Search users…",
    emptyMessage: "No users found.",
    addButtonLabel: "New user",
    // Members are org-wide whatever the header says, so `companyUuid` /
    // `companyUuids` keep the ones whose `companies` include one of them
    // (filtered per page — a page may come back short, `hasNext` still pages on).
    list: async (search, page, params) => {
      const res = await usersGetUsers({ search: search || undefined, page, limit: LIMIT });
      const wanted = new Set(
        [companyUuidParam(params), ...(params?.companyUuids ?? [])]
          .filter(Boolean)
          .map((uuid) => uuid.toLowerCase()),
      );
      const users =
        wanted.size > 0
          ? (res.items ?? []).filter((u) =>
              (u.companies ?? []).some((c) => wanted.has(c.uuid.toLowerCase())),
            )
          : (res.items ?? []);
      return {
        options: users.map((u) => ({ value: u.uuid, label: userLabel(u) })),
        hasNext: res.meta?.has_next ?? false,
      };
    },
    resolve: async (uuid) => {
      const u = await usersGetUser(uuid);
      return { value: u.uuid, label: userLabel(u) };
    },
  },
  candidate: {
    searchPlaceholder: "Search candidates…",
    emptyMessage: "No candidates found.",
    addButtonLabel: "New candidate",
    // Recruiting's candidates (`GET /hr/candidates`), name over email.
    list: async (search, page) => {
      const res = await hrCandidatesListCompanyCandidates({
        search: search || undefined,
        page,
        limit: LIMIT,
      });
      return {
        options: (res.items ?? []).map((c) => ({
          value: c.uuid,
          label: c.full_name || [c.first_name, c.last_name].filter(Boolean).join(" ") || c.uuid,
          hint: c.email ?? undefined,
        })),
        hasNext: res.meta?.has_next ?? false,
      };
    },
    resolve: async (uuid) => {
      const c = await hrCandidatesGetCompanyCandidate(uuid);
      return {
        value: c.uuid,
        label: c.full_name || [c.first_name, c.last_name].filter(Boolean).join(" ") || c.uuid,
      };
    },
  },
  procedure: {
    searchPlaceholder: "Search procedures…",
    emptyMessage: "No procedures found.",
    addButtonLabel: "New procedure",
    // Procedures endpoint returns the full list (no server-side search/paging);
    // `params.category_uuid` scopes it to one category for the WO cascade.
    list: async (search, _page, params) => {
      const categoryUuid = (params?.category_uuid as string | undefined) || undefined;
      const all = await proceduresListCompanyProcedures(
        categoryUuid ? { category_uuid: categoryUuid } : undefined,
        companyScope(params),
      );
      const q = (search ?? "").toLowerCase().trim();
      const filtered = q ? all.filter((p) => `${p.name} ${p.code}`.toLowerCase().includes(q)) : all;
      return {
        options: filtered.map((p) => ({ value: p.uuid, label: p.name, company: p.company })),
        hasNext: false,
      };
    },
    resolve: async (uuid) => {
      const all = await proceduresListCompanyProcedures();
      const p = all.find((x) => x.uuid === uuid);
      return p ? { value: p.uuid, label: p.name, company: p.company } : null;
    },
  },
  /**
   * Financial types (`/settings/accounting/financial-types`). Pass
   * `{ category }` to scope the picker — charge lines want `deduction`, pay
   * lines `pay` — otherwise every type is offered.
   */
  financial_type: {
    searchPlaceholder: "Search financial types…",
    emptyMessage: "No financial types found.",
    addButtonLabel: "New financial type",
    list: async (search, page, params) => {
      const category = params?.category;
      const res = await accountingFinancialTypesList(
        {
          search: search || undefined,
          page,
          limit: LIMIT,
          filters: category ? JSON.stringify({ category: { $eq: category } }) : undefined,
        },
        companyScope(params),
      );
      return {
        options: (res.items ?? []).map((t) => ({
          value: t.uuid,
          label: t.name,
          company: t.company ?? null,
        })),
        hasNext: res.meta?.has_next ?? false,
      };
    },
    resolve: async (uuid) => {
      const t = await accountingFinancialTypesGet(uuid);
      return { value: t.uuid, label: t.name, company: t.company ?? null };
    },
  },
  procedure_category: {
    searchPlaceholder: "Search categories…",
    emptyMessage: "No categories found.",
    addButtonLabel: "New category",
    list: async (search, _page, params) => {
      const all = await procedureCategoriesListProcedureCategories(undefined, companyScope(params));
      const q = (search ?? "").toLowerCase().trim();
      const filtered = q ? all.filter((c) => `${c.name} ${c.code}`.toLowerCase().includes(q)) : all;
      return {
        options: filtered.map((c) => ({ value: c.uuid, label: c.name, company: c.company })),
        hasNext: false,
      };
    },
    resolve: async (uuid) => {
      const all = await procedureCategoriesListProcedureCategories();
      const c = all.find((x) => x.uuid === uuid);
      return c ? { value: c.uuid, label: c.name, company: c.company } : null;
    },
  },
  /**
   * Inventory Asset types (`/fleet/asset-types`) — unpaginated like
   * `procedure_category`, so the whole list is fetched once and filtered
   * client-side. Only active types are offered here (`resolve` ignores that
   * flag so an asset already using a since-deactivated type still shows its
   * name).
   */
  asset_type: {
    searchPlaceholder: "Search asset types…",
    emptyMessage: "No asset types found.",
    addButtonLabel: "New asset type",
    // The catalogue is the organization's (no `company` on `AssetTypeRead`
    // since 2026-11-05), so the list ignores `params.companyUuid`.
    list: async (search) => {
      const all = await assetTypesListCompanyAssetTypes();
      const active = all.filter((t) => t.is_active);
      const q = (search ?? "").toLowerCase().trim();
      const filtered = q ? active.filter((t) => t.name.toLowerCase().includes(q)) : active;
      return {
        options: filtered.map((t) => ({ value: t.uuid, label: t.name, appliesTo: t.applies_to })),
        hasNext: false,
      };
    },
    resolve: async (uuid) => {
      const all = await assetTypesListCompanyAssetTypes();
      const t = all.find((x) => x.uuid === uuid);
      return t ? { value: t.uuid, label: t.name, appliesTo: t.applies_to } : null;
    },
  },
  place: {
    searchPlaceholder: "Search places…",
    emptyMessage: "No places found.",
    addButtonLabel: "New place",
    list: async (search, page) => {
      const res = await placesGetPlaces({ search: search || undefined, page, limit: LIMIT });
      return {
        options: (res.items ?? []).map((p) => ({ value: p.uuid, label: p.name || p.uuid })),
        hasNext: res.meta?.has_next ?? false,
      };
    },
    resolve: async (uuid) => {
      const p = await placesGetPlace(uuid);
      return { value: p.uuid, label: p.name || p.uuid };
    },
  },
  department: {
    searchPlaceholder: "Search departments…",
    emptyMessage: "No departments found.",
    addButtonLabel: "New department",
    list: async (search, page) => {
      const res = await departmentsListCompanyDepartments({
        search: search || undefined,
        page,
        limit: LIMIT,
      });
      return {
        options: (res.items ?? []).map((d) => ({ value: d.uuid, label: d.name })),
        hasNext: res.meta?.has_next ?? false,
      };
    },
    resolve: async (uuid) => {
      const d = await departmentsGetCompanyDepartment(uuid);
      return { value: d.uuid, label: d.name };
    },
  },
  /* Org teams (BAC-383): the group a driver or a load can be managed by instead
     of one dispatcher. The hint names the department, since two departments may
     each own a "D1"; an inactive team stays listed but cannot be picked.
     `params.companyUuids` keeps the teams covering any of those companies — a
     row assigned to a team that does not cover its company is a 400. */
  team: {
    searchPlaceholder: "Search teams…",
    emptyMessage: "No teams found.",
    addButtonLabel: "New team",
    list: async (search, page, params) => {
      const companyUuids = params?.companyUuids?.filter(Boolean) ?? [];
      const res = await teamsListTeams({
        search: search || undefined,
        page,
        limit: LIMIT,
        filters:
          companyUuids.length > 0
            ? JSON.stringify({ "companies.uuid": { $in: companyUuids } })
            : undefined,
      });
      return {
        options: (res.items ?? []).map((t) => ({
          value: t.uuid,
          label: t.name,
          hint: t.is_active ? t.department.name : `${t.department.name} · inactive`,
          disabled: !t.is_active,
        })),
        hasNext: res.meta?.has_next ?? false,
      };
    },
    resolve: async (uuid) => {
      const t = await teamsGetTeam(uuid);
      return { value: t.uuid, label: t.name, hint: t.department.name };
    },
  },
  /**
   * The organization's companies the user can access — the ONE form-level
   * company picker (single: a write's target / an Assign or Transfer
   * destination; `multiple`: `company_uuids`). Read from the auth-me cache
   * (`GET /auth/me/context`), no request: `EntitySelect` re-keys the list when
   * that cache changes. `params.only` narrows to the current selection
   * (`useSelectedCompanyUuids()`), `params.exclude` drops companies. The
   * header scope picker is `CompanySelector`; an RHF create form under the
   * selection uses `CompanyField` (hidden under one company).
   */
  company: {
    searchPlaceholder: "Search companies…",
    emptyMessage: "No companies found.",
    // There is no create-in-place: companies are made in Administration → Organization.
    addButtonLabel: "New company",
    list: async (search, _page, params) => ({
      options: companyOptions(cachedCompanies(), search, {
        only: params?.only,
        exclude: params?.exclude,
      }),
      hasNext: false,
    }),
    resolve: async (uuid) => {
      const [option] = companyOptions(cachedCompanies(), undefined, { only: [uuid] });
      return option ?? null;
    },
  },
};
