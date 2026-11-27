import { parseApiTimestamp } from "./message-time";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

/** "2d ago", "3h ago", "in 5d" — the short distance a feed row shows (Figma 4973:71850). */
export function shortTimeAgo(iso: string | null | undefined, now: Date = new Date()): string {
  const date = parseApiTimestamp(iso);
  if (!date) return "";
  const diff = now.getTime() - date.getTime();
  const distance = Math.abs(diff);
  if (distance < MINUTE) return "just now";
  const unit =
    distance < HOUR
      ? `${Math.floor(distance / MINUTE)}m`
      : distance < DAY
        ? `${Math.floor(distance / HOUR)}h`
        : distance < WEEK
          ? `${Math.floor(distance / DAY)}d`
          : distance < MONTH
            ? `${Math.floor(distance / WEEK)}w`
            : distance < YEAR
              ? `${Math.floor(distance / MONTH)}mo`
              : `${Math.floor(distance / YEAR)}y`;
  return diff >= 0 ? `${unit} ago` : `in ${unit}`;
}
