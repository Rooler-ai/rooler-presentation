/** Coverage term labels and the no-access hint, shared across the insurance tabs. */
/**
 * The coverages come from `GET /safety/claims/insurance-policies`, which needs
 * `claim:read` or `fleet_insurance:read` — a member with neither sees this next
 * to an empty picker.
 */
export const COVERAGES_NO_ACCESS_HINT =
  "Your role can't see the coverages (it needs the claims or fleet insurance read permission) — ask an admin.";

export const SCHEDULE_TYPE_LABEL: Record<string, string> = {
  listed: "Listed schedule",
  all_owned: "All owned units",
};

export const COVERS_UNITS_LABEL: Record<string, string> = {
  trucks: "trucks",
  trailers: "trailers",
  both: "trucks and trailers",
};

export const REPORT_FREQUENCY_LABEL: Record<string, string> = {
  none: "No usage reports",
  monthly: "Monthly report",
  quarterly: "Quarterly report",
};

export const REPORT_BASIS_LABEL: Record<string, string> = {
  units: "by units",
  miles: "by miles",
  both: "by units and miles",
};

export const MONTH_LABELS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;
