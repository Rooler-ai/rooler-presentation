import { formatDate } from "@/shared/lib/format";

const US_DATE = /\b(\d{2})\/(\d{2})\/(\d{4})\b/g;

/**
 * A qualification-file tile's second line in the app's date format. The
 * backend writes it with the date as MM/DD/YYYY ("Signed 10/02/2026",
 * "Expires 05/14/2029" — `sub_line` in `app/hr/hiring/services/
 * documents_rules.py`); the verb is the backend's, the date becomes
 * `formatDate`'s ("Signed Oct 02, 2026"). Lines without a date ("Not
 * uploaded") pass through.
 */
export const formatSlotSub = (sub: string): string =>
  sub.replace(US_DATE, (match, month: string, day: string, year: string) => {
    // `Date` rolls an impossible day over (13/45 → next February); keep those as written.
    const date = new Date(Number(year), Number(month) - 1, Number(day));
    const real =
      date.getFullYear() === Number(year) &&
      date.getMonth() === Number(month) - 1 &&
      date.getDate() === Number(day);
    return real ? formatDate(`${year}-${month}-${day}`) : match;
  });
