/**
 * Dispatchers API — the SINGLE isolation point for the generated client.
 *
 * A dispatcher is an organization member whose role holds `trip:dispatch`;
 * `uuid` IS the member's user uuid. The list follows the `?company=` selection
 * through the `X-Company-IDs` header (members with access to ANY selected
 * company, each once; no `?company=` = every accessible company) — the entity
 * sends no company parameter of its own. The detail is selection-scoped too
 * (404 outside it) unless `includeDeleted` asks for a member who no longer
 * dispatches for the selection: label hydration of a saved reference only.
 * If the backend moves the endpoints, regenerate the client and update ONLY
 * the import block + the call bodies below.
 */
import {
  dispatchersGetDispatcherRoute,
  dispatchersListDispatchersRoute,
  dispatchersUpdateDispatcherRoute,
} from "@/shared/api/generated/dispatchers/dispatchers";
import type {
  DispatcherRead,
  DispatcherUpdate,
  DispatchersListDispatchersRouteParams,
  PageDispatcherRead,
} from "@/shared/api/generated/models";

/** Location-agnostic params type so the rest of the app never imports the generated name. */
export type DispatchersListParams = DispatchersListDispatchersRouteParams;
/** `PATCH /dispatchers/{uuid}`: the 1–5 `rating` and `phone_2`, `null` clears either. */
export type DispatcherUpdateBody = DispatcherUpdate;

export interface DispatcherDetailOptions {
  /** Resolve a member outside the selection too — only to name a saved value, never for a page. */
  includeDeleted?: boolean;
}

async function listDispatchers(params?: DispatchersListParams): Promise<PageDispatcherRead> {
  return dispatchersListDispatchersRoute(params);
}

async function getDispatcherDetail(
  uuid: string,
  options?: DispatcherDetailOptions,
): Promise<DispatcherRead> {
  return dispatchersGetDispatcherRoute(
    uuid,
    options?.includeDeleted ? { include_deleted: true } : undefined,
  );
}

/** The only dispatcher write: a member's rating and second phone (BAC-429). Answers the fresh read. */
async function updateDispatcher(uuid: string, body: DispatcherUpdateBody): Promise<DispatcherRead> {
  return dispatchersUpdateDispatcherRoute(uuid, body);
}

export const dispatchersApi = {
  listDispatchers,
  getDispatcherDetail,
  updateDispatcher,
};
