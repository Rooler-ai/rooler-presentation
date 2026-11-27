/**
 * The SMS outlook page's `?tab=` views: the overview (today's standing and the
 * 12-month outlook, one card per BASIC), the records behind it, and the
 * month-by-month detail of the outlook.
 */
export const SMS_VIEWS = ["overview", "records", "monthly"] as const;
export type SmsView = (typeof SMS_VIEWS)[number];

export const SMS_VIEW_LABELS: Record<SmsView, string> = {
  overview: "Overview",
  records: "Records",
  monthly: "Month by month",
};

/** The query param the strip writes (`?view=`, the plan's first name, is read as an alias). */
export const SMS_VIEW_PARAM = "tab";

/** The overview's drill-down: `?category=<record key>` opens one BASIC's page in place of the cards. */
export const SMS_CATEGORY_PARAM = "category";

/** The first design's two views, kept as aliases so an old link still opens something sensible. */
const LEGACY_VIEWS: Record<string, SmsView> = { record: "overview", outlook: "monthly" };

export const isSmsView = (value: unknown): value is SmsView =>
  typeof value === "string" && (SMS_VIEWS as readonly string[]).includes(value);

/**
 * The views this user gets: "Records" needs the release flag and `carrier:read`
 * (every `/carriers/mine/sms*` route requires it); the overview and the
 * monthly view draw the outlook, the route's own `inspection:read`, and add
 * the record's percentiles when they are allowed.
 */
export const availableSmsViews = (recordAllowed: boolean): SmsView[] =>
  recordAllowed ? [...SMS_VIEWS] : ["overview", "monthly"];

/** The view to draw for a `?tab=` value: the overview by default. */
export function resolveSmsView(param: string | null | undefined, recordAllowed: boolean): SmsView {
  const available = availableSmsViews(recordAllowed);
  const wanted = isSmsView(param) ? param : param ? LEGACY_VIEWS[param] : undefined;
  if (wanted && available.includes(wanted)) return wanted;
  return "overview";
}
