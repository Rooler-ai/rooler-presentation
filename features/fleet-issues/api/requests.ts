/**
 * Thin wrappers over the generated fleet-issues client — one adapter file to fix
 * if the backend relocates the tag on a regen.
 */
import {
  fleetIssuesArchiveCompanyIssue,
  fleetIssuesCreateCompanyIssue,
  fleetIssuesCreateIssueTask,
  fleetIssuesDeleteCompanyIssue,
  fleetIssuesDeleteIssueTask,
  fleetIssuesGetCompanyIssue,
  fleetIssuesIssuesCounts,
  fleetIssuesListCompanyIssues,
  fleetIssuesListIssueShopSearches,
  fleetIssuesListIssueTasks,
  fleetIssuesSearchIssueShops,
  fleetIssuesSelectIssueShop,
  fleetIssuesUnarchiveCompanyIssue,
  fleetIssuesUpdateCompanyIssue,
  fleetIssuesUpdateIssueTask,
  fleetIssuesViewIssueShop,
} from "@/shared/api/generated/fleet-issues/fleet-issues";

import type { PageIssueListRead } from "@/shared/api/generated/models";

import type {
  ShopSearchCreate,
  ShopSearchRead,
  ShopSelectRequest,
  ShopViewRequest,
} from "../model/shop-types";

import type {
  FleetIssuesListCompanyIssuesParams,
  IssueCreate,
  IssueListRead,
  IssueRead,
  IssueTaskCreate,
  IssueTaskUpdate,
  IssueUpdate,
} from "../model/types";

/**
 * The generated client types issues without the service-tracking fields the
 * backend actually returns (see `IssueTrackingReadFields` in model/types — the
 * UI is ahead of the published spec). These wrappers assert the real read shape
 * at the adapter boundary so the rest of the feature sees the domain types.
 */
type IssueListPage = Omit<PageIssueListRead, "items"> & { items?: IssueListRead[] };

export const fleetIssuesApi = {
  list: (params: FleetIssuesListCompanyIssuesParams) =>
    fleetIssuesListCompanyIssues(params) as Promise<IssueListPage>,
  counts: (params: FleetIssuesListCompanyIssuesParams) => fleetIssuesIssuesCounts(params),
  get: (uuid: string) => fleetIssuesGetCompanyIssue(uuid) as Promise<IssueRead>,
  create: (data: IssueCreate) => fleetIssuesCreateCompanyIssue(data) as Promise<IssueRead>,
  update: (uuid: string, data: IssueUpdate) =>
    fleetIssuesUpdateCompanyIssue(uuid, data) as Promise<IssueRead>,
  remove: (uuid: string) => fleetIssuesDeleteCompanyIssue(uuid),
  archive: (uuid: string) => fleetIssuesArchiveCompanyIssue(uuid),
  unarchive: (uuid: string) => fleetIssuesUnarchiveCompanyIssue(uuid),

  listTasks: (uuid: string) => fleetIssuesListIssueTasks(uuid),
  createTask: (uuid: string, data: IssueTaskCreate) => fleetIssuesCreateIssueTask(uuid, data),
  updateTask: (uuid: string, taskUuid: string, data: IssueTaskUpdate) =>
    fleetIssuesUpdateIssueTask(uuid, taskUuid, data),
  removeTask: (uuid: string, taskUuid: string) => fleetIssuesDeleteIssueTask(uuid, taskUuid),

  /**
   * Repair-shop hunt (Google Places). Every call to `searchShops` creates a NEW
   * search row — searches are immutable, `view`/`select` only annotate one. The
   * backend 400s here when the issue has no latitude/longitude (that pair is the
   * search anchor) and when `GOOGLE_MAPS_API_KEY` is unset; `lib/shop-search`
   * tells those two apart for callers.
   */
  searchShops: (uuid: string, data: ShopSearchCreate): Promise<ShopSearchRead> =>
    fleetIssuesSearchIssueShops(uuid, data),
  listShopSearches: (uuid: string): Promise<ShopSearchRead[]> =>
    fleetIssuesListIssueShopSearches(uuid),
  viewShop: (uuid: string, searchUuid: string, data: ShopViewRequest): Promise<ShopSearchRead> =>
    fleetIssuesViewIssueShop(uuid, searchUuid, data),
  /**
   * Picks the shop for this issue. The place must be one of THIS search's
   * results (400 otherwise), and the quote fields are replaced wholesale —
   * anything omitted comes back null, so callers always send the full set.
   */
  selectShop: (
    uuid: string,
    searchUuid: string,
    data: ShopSelectRequest,
  ): Promise<ShopSearchRead> => fleetIssuesSelectIssueShop(uuid, searchUuid, data),
};
