/**
 * The pieces the detail page mounts. Everything else in this folder — the
 * search form, the result rows, the quote dialog, the map pins —
 * is internal to the shop panel.
 */
export { IssueShopsPanel } from "./issue-shops-panel";
export {
  IssueShopsProvider,
  useIssueShops,
  useIssueShopsState,
  type IssueShopsMapState,
  type IssueShopsState,
} from "./issue-shops-context";
export { IssueShopActivity } from "./issue-shop-activity";
export {
  ShopPlaceCard,
  ShopCardCallButton,
  ShopCardMapsButton,
  shopCardActionClass,
  type ShopPlaceCardProps,
  CLOSED_LABELS,
  shopDirectMiles,
} from "./shop-place-card";
