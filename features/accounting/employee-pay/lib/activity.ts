import { formatMoney, titleCase } from "@/shared/lib/format";

// `amount` is a charge's or a pay line's, in their edit entries (`charge_edited`, `pay_edited`).
const MONEY_FIELDS = new Set(["salary_amount", "commission_amount", "bonus", "amount"]);

const FIELD_LABELS: Record<string, string> = {
  salary_amount: "Salary",
  commission_amount: "Commission",
  bonus: "Bonus",
  absent_days: "Absent days",
  note: "Note",
};

const isChange = (value: unknown): value is { from?: unknown; to?: unknown } =>
  typeof value === "object" && value !== null && ("from" in value || "to" in value);

const show = (field: string, value: unknown): string => {
  if (value === null || value === undefined || value === "") {
    // A commission with no typed amount is the calculated one.
    return field === "commission_amount" ? "calculated" : "empty";
  }
  if (MONEY_FIELDS.has(field)) return formatMoney(value as string | number);
  return String(value);
};

/**
 * The fields a "saved" activity entry changed, as "Bonus: $0.00 → $200.00".
 * Only `{from, to}` pairs are read — the other actions keep their details in
 * the backend's sentence, and their `changes` are plain values.
 */
export const describeActivityChanges = (changes: unknown): string[] => {
  if (typeof changes !== "object" || changes === null) return [];
  return Object.entries(changes as Record<string, unknown>)
    .filter((entry): entry is [string, { from?: unknown; to?: unknown }] => isChange(entry[1]))
    .map(
      ([field, change]) =>
        `${FIELD_LABELS[field] ?? titleCase(field)}: ${show(field, change.from)} → ${show(field, change.to)}`,
    );
};
