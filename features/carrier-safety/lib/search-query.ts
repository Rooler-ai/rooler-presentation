import { normalizeDot } from "./dot";

/** Name search needs this many characters (handoff §1). */
export const MIN_NAME_QUERY_LENGTH = 3;

export type CarrierSearchField = "dot_number" | "mc_number" | "name";

export type CarrierSearchQuery =
  | { by: "dot_number"; value: string }
  | { by: "mc_number"; value: string }
  | { by: "name"; value: string };

export const CARRIER_SEARCH_FIELD_OPTIONS: ReadonlyArray<{
  value: CarrierSearchField;
  label: string;
}> = [
  { value: "dot_number", label: "DOT" },
  { value: "mc_number", label: "MC" },
  { value: "name", label: "Name" },
];

export const CARRIER_SEARCH_FIELD_PLACEHOLDER: Record<CarrierSearchField, string> = {
  dot_number: "Search by USDOT number",
  mc_number: "Search by MC number",
  name: "Search by carrier name",
};

/**
 * `text` under the `field` a {@link CARRIER_SEARCH_FIELD_OPTIONS} control
 * picked — the backend wants exactly one of `dot_number` / `mc_number` /
 * `name` (handoff §1), so the box always knows which one it's sending instead
 * of guessing from the text alone. DOT and MC both accept any spelling with
 * digits in it (`USDOT 54283`, `MC-136818`, bare `54283`) since `normalizeDot`
 * strips everything else; `name` needs `MIN_NAME_QUERY_LENGTH`+ characters.
 *
 * `null` when there is nothing searchable yet (blank, no digits for DOT/MC,
 * or a name under 3 chars).
 */
export function parseCarrierSearchField(
  input: string,
  field: CarrierSearchField,
): CarrierSearchQuery | null {
  const text = input.trim();
  if (text === "") return null;

  if (field === "name") {
    return text.length >= MIN_NAME_QUERY_LENGTH ? { by: "name", value: text } : null;
  }

  const value = normalizeDot(text);
  return value ? { by: field, value } : null;
}
