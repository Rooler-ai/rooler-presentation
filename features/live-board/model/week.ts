import { eachDayOfInterval, endOfWeek, format, startOfWeek } from "date-fns";

/** The week the board's week column shows. */
export interface BoardWeek {
  /** Monday … Sunday, at local midnight. */
  days: Date[];
  /** `YYYY-MM-DD` bounds for `GET /live-board/calendar` (both or neither). */
  startDate: string;
  endDate: string;
}

/**
 * The Monday-to-Sunday week around `now`, counted the way the calendar counts
 * it. The board sends these bounds rather than letting the endpoint default
 * to "this week": the server's clock decides that default, and the headers
 * must name the same days the cards were fetched for.
 */
export function getBoardWeek(now: Date = new Date()): BoardWeek {
  const start = startOfWeek(now, { weekStartsOn: 1 });
  const end = endOfWeek(now, { weekStartsOn: 1 });
  return {
    days: eachDayOfInterval({ start, end }),
    startDate: format(start, "yyyy-MM-dd"),
    endDate: format(end, "yyyy-MM-dd"),
  };
}
