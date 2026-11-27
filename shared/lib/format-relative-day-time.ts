const timeFormatter = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const dayFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const dayYearFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/**
 * ISO datetime → "Today, 11:40 AM" / "Yesterday, 9:05 AM" / "Oct 16, 11:40 AM"
 * (the year added once it is not this one), — when missing or unreadable.
 * The Activity feed's time pill (Figma 5526:78195).
 */
export const formatRelativeDayTime = (
  value: string | null | undefined,
  now: Date = new Date(),
): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  const day = isSameDay(date, now)
    ? "Today"
    : isSameDay(date, yesterday)
      ? "Yesterday"
      : date.getFullYear() === now.getFullYear()
        ? dayFormatter.format(date)
        : dayYearFormatter.format(date);

  return `${day}, ${timeFormatter.format(date)}`;
};
