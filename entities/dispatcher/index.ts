/**
 * Dispatcher entity — read primitives shared across features. A dispatcher is
 * an organization member whose role holds `trip:dispatch`; its uuid is the
 * member's USER uuid. The list follows the `?company=` selection, the detail is
 * the same member under every selection it has access to (404 outside). The
 * list/detail UI lives in `features/dispatchers`.
 */
export {
  useInfiniteDispatchersQuery,
  useDispatcherDetailQuery,
  useUpdateDispatcherMutation,
  type DispatchersQueryParams,
} from "./hooks";

export {
  dispatchersApi,
  dispatcherKeys,
  type DispatchersListParams,
  type DispatcherDetailOptions,
  type DispatcherUpdateBody,
} from "./api";

export {
  mapApiDispatcherToRow,
  dispatcherDisplayName,
  type DispatcherRow,
  type DispatcherCompany,
  dispatcherStatusBadge,
  dispatcherOnlineBadge,
} from "./model";

// Feature-neutral type alias so consumers never import the generated name.
export type { DispatcherRead as Dispatcher } from "@/shared/api/generated/models";
