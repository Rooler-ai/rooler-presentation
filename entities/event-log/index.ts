/**
 * Event log entity — a record's history (`GET /core/event-logs`) as Activity
 * cards, shared by every detail page that shows one (the truck's and the
 * inspection's Activity tabs): the entry mapping, the paged query and the
 * feed. Import from `@/entities/event-log` only.
 */
export * from "./model";
export { useOwnerActivityQuery } from "./hooks";
export * from "./ui";
