/**
 * Regroup providers by job-to-be-done instead of technical category. The
 * backend's `category` is a taxonomy of *provider types* (calendar, storage,
 * accounting) — useful for search, less useful when you're deciding whether to
 * turn something on. Ops users think in outcomes: "I want interviews on my
 * calendar", "I want the books to sync". So we translate.
 *
 * Unknown categories collapse into `other` so a newly-onboarded provider
 * type shows up somewhere sensible instead of vanishing.
 */
export type JobKey =
  "comms" | "calendar" | "accounting" | "storage" | "identity" | "telematics" | "other";

export interface Job {
  key: JobKey;
  label: string;
  eyebrow: string;
  blurb: string;
}

export const JOBS: Record<JobKey, Job> = {
  comms: {
    key: "comms",
    label: "Talk to your team",
    eyebrow: "COMMS",
    blurb: "Route alerts and updates where people already look.",
  },
  calendar: {
    key: "calendar",
    label: "Own your time",
    eyebrow: "CALENDAR",
    blurb: "Sync interviews and reviews without leaving Rooler.",
  },
  accounting: {
    key: "accounting",
    label: "Sync your books",
    eyebrow: "ACCOUNTING",
    blurb: "Push invoices, bills, and settlements to your ledger.",
  },
  storage: {
    key: "storage",
    label: "Keep the paper trail",
    eyebrow: "STORAGE",
    blurb: "Send files and receipts to your document system of record.",
  },
  identity: {
    key: "identity",
    label: "Sign in with",
    eyebrow: "IDENTITY",
    blurb: "Let people sign in with an account they already have.",
  },
  telematics: {
    key: "telematics",
    label: "Read the road",
    eyebrow: "TELEMATICS",
    blurb: "Pull ELD, GPS, and fuel data straight from the truck.",
  },
  other: {
    key: "other",
    label: "Everything else",
    eyebrow: "MORE",
    blurb: "Connections that don't fit a single lane.",
  },
};

/** Best-effort mapping from backend category strings to a job bucket. */
export const jobKeyForCategory = (category: string | null | undefined): JobKey => {
  const c = (category ?? "").toLowerCase();
  if (!c) return "other";
  if (c.includes("chat") || c.includes("comm") || c.includes("slack") || c.includes("email"))
    return "comms";
  if (c.includes("calendar") || c.includes("schedul")) return "calendar";
  if (
    c.includes("account") ||
    c.includes("bookkeep") ||
    c.includes("finance") ||
    c.includes("factor")
  )
    return "accounting";
  if (c.includes("storage") || c.includes("file") || c.includes("drive") || c.includes("doc"))
    return "storage";
  if (c.includes("auth") || c.includes("identity") || c.includes("sso")) return "identity";
  if (c.includes("eld") || c.includes("gps") || c.includes("telem") || c.includes("fleet"))
    return "telematics";
  return "other";
};

/**
 * The line under a provider's name: its own catalog `description`, or — for a
 * row that has none yet — its job's blurb.
 */
export const providerDescription = (provider: {
  description?: string | null;
  category?: string | null;
}): string => provider.description?.trim() || JOBS[jobKeyForCategory(provider.category)].blurb;

/** Ordered job list for stable rendering. */
export const JOB_ORDER: JobKey[] = [
  "comms",
  "calendar",
  "accounting",
  "telematics",
  "storage",
  "identity",
  "other",
];
