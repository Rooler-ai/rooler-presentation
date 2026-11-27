/** US states + DC: `value` = 2-letter code, `label` = "Name (CODE)". Sorted by label. */

export type UsStateOption = { value: string; label: string };

const US_STATE_ROWS: readonly [code: string, name: string][] = [
  ["AL", "Alabama"],
  ["AK", "Alaska"],
  ["AZ", "Arizona"],
  ["AR", "Arkansas"],
  ["CA", "California"],
  ["CO", "Colorado"],
  ["CT", "Connecticut"],
  ["DE", "Delaware"],
  ["DC", "District of Columbia"],
  ["FL", "Florida"],
  ["GA", "Georgia"],
  ["HI", "Hawaii"],
  ["ID", "Idaho"],
  ["IL", "Illinois"],
  ["IN", "Indiana"],
  ["IA", "Iowa"],
  ["KS", "Kansas"],
  ["KY", "Kentucky"],
  ["LA", "Louisiana"],
  ["ME", "Maine"],
  ["MD", "Maryland"],
  ["MA", "Massachusetts"],
  ["MI", "Michigan"],
  ["MN", "Minnesota"],
  ["MS", "Mississippi"],
  ["MO", "Missouri"],
  ["MT", "Montana"],
  ["NE", "Nebraska"],
  ["NV", "Nevada"],
  ["NH", "New Hampshire"],
  ["NJ", "New Jersey"],
  ["NM", "New Mexico"],
  ["NY", "New York"],
  ["NC", "North Carolina"],
  ["ND", "North Dakota"],
  ["OH", "Ohio"],
  ["OK", "Oklahoma"],
  ["OR", "Oregon"],
  ["PA", "Pennsylvania"],
  ["RI", "Rhode Island"],
  ["SC", "South Carolina"],
  ["SD", "South Dakota"],
  ["TN", "Tennessee"],
  ["TX", "Texas"],
  ["UT", "Utah"],
  ["VT", "Vermont"],
  ["VA", "Virginia"],
  ["WA", "Washington"],
  ["WV", "West Virginia"],
  ["WI", "Wisconsin"],
  ["WY", "Wyoming"],
];

const formatStateOptionLabel = (name: string, code: string): string => `${name} (${code})`;

const US_STATE_OPTIONS_UNSORTED: UsStateOption[] = US_STATE_ROWS.map(([code, name]) => ({
  value: code,
  label: formatStateOptionLabel(name, code),
}));

export const US_STATE_OPTIONS: readonly UsStateOption[] = [...US_STATE_OPTIONS_UNSORTED].sort(
  (a, b) => a.label.localeCompare(b.label, "en", { sensitivity: "base" }),
);

/**
 * The two-letter code of a state given as its code or as its name ("Texas",
 * "texas", "TX" → "TX"); `null` for anything that is not a US state or DC.
 *
 * For a value an API reads back as a NAME but takes as a CODE — the driver's
 * licence state does (`us_state`): a form pre-filled with "Texas" held a value
 * the same API refused, with a 500, when it was saved back.
 */
export const usStateCodeOf = (value: string | null | undefined): string | null => {
  const text = value?.trim().toLowerCase();
  if (!text) return null;
  const row = US_STATE_ROWS.find(
    ([code, name]) => code.toLowerCase() === text || name.toLowerCase() === text,
  );
  return row ? row[0] : null;
};

/** Uppercase 2-letter code when it matches a known state; otherwise keep trimmed text. */
export const normalizeUsStateValue = (raw: string): string => {
  const t = raw.trim();
  if (!t) return "";
  const u = t.toUpperCase();
  return US_STATE_OPTIONS.some((o) => o.value === u) ? u : t;
};

export const buildStateComboboxOptions = (
  currentValue: string,
): { value: string; label: string }[] => {
  const trimmed = currentValue.trim();
  if (!trimmed) return [...US_STATE_OPTIONS];
  const normalized = normalizeUsStateValue(trimmed);
  const known = US_STATE_OPTIONS.some((o) => o.value === normalized);
  if (known) return [...US_STATE_OPTIONS];
  return [{ value: trimmed, label: `${trimmed} (saved)` }, ...US_STATE_OPTIONS];
};
