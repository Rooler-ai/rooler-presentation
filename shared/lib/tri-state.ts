/**
 * Yes / no / unknown — a nullable boolean (`true | false | null`) as the
 * string a select holds. "unknown" is a real option rather than an empty
 * value, so the user can go back to it after picking yes or no.
 *
 * The field is `EditTriStateField` (`@/shared/ui`); the schema side is
 * `z.enum(TRI_STATE_VALUES)`.
 */
export const TRI_STATE_VALUES = ["yes", "no", "unknown"] as const;

export type TriState = (typeof TRI_STATE_VALUES)[number];

export const TRI_STATE_OPTIONS: ReadonlyArray<{ value: TriState; label: string }> = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "unknown", label: "Unknown" },
];

/** Record → form: `null` / absent is "unknown". */
export const toTriState = (value: boolean | null | undefined): TriState =>
  value == null ? "unknown" : value ? "yes" : "no";

/** Form → payload: "unknown" clears the value (`null`). */
export const fromTriState = (value: TriState): boolean | null =>
  value === "unknown" ? null : value === "yes";

/** Read views: "Yes" / "No", and `null` for unknown so the cell shows its dash. */
export const triStateLabel = (value: boolean | null | undefined): string | null =>
  value == null ? null : value ? "Yes" : "No";
