/**
 * Inspections tab of the driver detail page (spec §33) — the roadside
 * inspections matched to the driver, the "Needs a person" cards that offer
 * him, his crashes and how his inspection score adds up. Composed from the
 * inspection feature; the route passes it to the drivers view as a slot.
 */
export { DriverInspectionsTab, type DriverInspectionsTabProps } from "./ui/driver-inspections-tab";
export { useDriverInspectionsBadgeCount } from "./model/use-driver-inspections-tab";
