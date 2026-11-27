/**
 * Calendar widget — public API.
 * Import from `@/widgets/calendar` only.
 */
export { BigCalendar } from "./ui";
export { CalendarProvider, useCalendarContext, calendarEtiquettes } from "./model";
/** Board payload → the calendar views' `drivers` / `events` — also used by the
 *  dispatcher-scoped board in `widgets/dispatcher-gross`. */
export {
  toCalendarEvent,
  toGrossBoardCreateRequest,
  transformGroups,
} from "./lib/transform-gross-board";
export type { CurrentAssignment } from "./lib/transform-gross-board";
