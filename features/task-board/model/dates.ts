import { differenceInCalendarDays, format, isThisYear } from "date-fns";

import type { TaskRead } from "@/shared/api/generated/models";
import { parseIsoDate, toIsoDate } from "@/shared/lib/format";

/** "10 Oct" — with the year only when it isn't this one. `—` when unset. */
export function formatTaskDate(iso: string | null | undefined): string {
  const date = iso ? parseIsoDate(iso) : undefined;
  if (!date) return "—";
  return format(date, isThisYear(date) ? "d MMM" : "d MMM yyyy");
}

/** Past its due date and still not in a done column. `today` is ISO `yyyy-mm-dd`. */
export function isTaskOverdue(
  task: Pick<TaskRead, "due_date" | "column">,
  today: string = toIsoDate(new Date()),
): boolean {
  return Boolean(task.due_date) && !task.column.is_done && task.due_date! < today;
}

/** How a due date reads next to the date itself, and how loud it should be. */
export interface TaskDueHint {
  text: string;
  tone: "overdue" | "soon" | "calm";
}

/** Past this many days ahead the date alone says enough. */
const DUE_HINT_HORIZON_DAYS = 14;

/**
 * "3 days overdue", "Due today", "Tomorrow", "In 5 days" — what the due date
 * means today. `null` for a card that is done, has no due date, or is due far
 * enough ahead that the date alone says it. `today` is ISO `yyyy-mm-dd`.
 */
export function taskDueHint(
  task: Pick<TaskRead, "due_date" | "column">,
  today: string = toIsoDate(new Date()),
): TaskDueHint | null {
  const due = task.due_date ? parseIsoDate(task.due_date) : undefined;
  const now = parseIsoDate(today);
  if (!due || !now || task.column.is_done) return null;
  const days = differenceInCalendarDays(due, now);
  if (days < 0) {
    return { text: `${-days} ${days === -1 ? "day" : "days"} overdue`, tone: "overdue" };
  }
  if (days === 0) return { text: "Due today", tone: "soon" };
  if (days === 1) return { text: "Tomorrow", tone: "soon" };
  if (days > DUE_HINT_HORIZON_DAYS) return null;
  return { text: `In ${days} days`, tone: "calm" };
}
