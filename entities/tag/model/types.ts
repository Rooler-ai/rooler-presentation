export type {
  TagRead,
  TagDetailRead,
  TagCreate,
  TagUpdate,
  TagAssignByName,
  TagListResponse,
  TagsOnOwnerResponse,
  TaggedItemRef,
  TaggedItemsResponse,
} from "@/shared/api/generated/models";

/**
 * Owner types the backend accepts for tag assignments (generic owner pattern).
 * Extend as backend registers more (work_orders, inspections, fleet_issues, …).
 */
export type TagOwnerType =
  | "claims"
  | "loads"
  | "drivers"
  | "trucks"
  | "trailers"
  | "brokers"
  // A dispatcher (an organization member), keyed by the user uuid (BAC-429).
  | "dispatchers";
