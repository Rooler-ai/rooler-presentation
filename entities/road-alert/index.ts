/**
 * Road alerts — what the driver app's navigator warned the driver about on
 * the road ahead (a low bridge, a weight or axle limit, a road closed to
 * trucks, an unprotected rail crossing): `GET /tracking/road-warnings` plus
 * the live `road_alert` messages of the record's own channel. Shared by the
 * load page (the Road alerts tab, the map's pins) and the truck page's card:
 * the row and hazard model, the query + live hooks, the labels in US units and
 * the list. Needs `tracking_position:read`. Import from `@/entities/road-alert`
 * only.
 */
export * from "./model";
export * from "./lib";
export * from "./hooks";
export * from "./ui";
export { roadAlertKeys } from "./api";
