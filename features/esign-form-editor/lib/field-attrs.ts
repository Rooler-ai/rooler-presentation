import type { EsignFieldRead } from "@/shared/api/generated/models";

/**
 * A field placeholder in a typed document (docs/guides/esign/handoff.md
 * "Writing a document"):
 *
 *   <span data-field="driver_text" data-label="Bank name" data-required="true" data-size="large"></span>
 *
 * Rooler fields carry only `data-field`; the driver's text / number / checkbox
 * fields take a label, required and (text, number) a size.
 */
export const ESIGN_FIELD_SIZES = ["small", "medium", "large", "full"] as const;
export type EsignFieldSize = (typeof ESIGN_FIELD_SIZES)[number];

export interface EsignFieldAttrs {
  key: string;
  label: string | null;
  required: boolean;
  size: EsignFieldSize | null;
}

export type EsignFieldGroup = "rooler" | "driver" | "carrier";

export const ESIGN_FIELD_GROUPS: readonly EsignFieldGroup[] = ["rooler", "driver", "carrier"];

/** The Insert menu's headings. */
export const ESIGN_FIELD_GROUP_LABEL: Record<EsignFieldGroup, string> = {
  rooler: "Filled by Rooler",
  driver: "The driver fills",
  carrier: "You fill",
};

const isSize = (value: string | null): value is EsignFieldSize =>
  value !== null && (ESIGN_FIELD_SIZES as readonly string[]).includes(value);

/** Node attrs from the element's attributes (`el.getAttribute`), `null` when it isn't a field. */
export function fieldAttrsFromHtml(
  getAttribute: (name: string) => string | null,
): EsignFieldAttrs | null {
  const key = getAttribute("data-field")?.trim();
  if (!key) return null;
  const label = getAttribute("data-label")?.trim() || null;
  const size = getAttribute("data-size");
  return {
    key,
    label,
    required: getAttribute("data-required") === "true",
    size: isSize(size) ? size : null,
  };
}

/**
 * The span's attributes, in the documented order. Only what is set is written:
 * a Rooler field stays a bare `data-field`, `data-required` appears only as "true".
 */
export function fieldAttrsToHtml(attrs: EsignFieldAttrs): Record<string, string> {
  const html: Record<string, string> = { "data-field": attrs.key };
  if (attrs.label) html["data-label"] = attrs.label;
  if (attrs.required) html["data-required"] = "true";
  if (attrs.size) html["data-size"] = attrs.size;
  return html;
}

/**
 * The field's group: from `GET /esign/forms/fields` when the key is listed,
 * else by the documented prefixes (`driver_…`, `carrier_…`; the rest is Rooler's).
 */
export function fieldGroupOf(
  key: string,
  fieldsByKey: ReadonlyMap<string, EsignFieldRead>,
): EsignFieldGroup {
  const group = fieldsByKey.get(key)?.group;
  if (group === "rooler" || group === "driver" || group === "carrier") return group;
  if (key.startsWith("driver_")) return "driver";
  if (key.startsWith("carrier_")) return "carrier";
  return "rooler";
}

/** The chip's text: the label typed for it, else the field's name, else its key. */
export function fieldChipLabel(
  attrs: Pick<EsignFieldAttrs, "key" | "label">,
  fieldsByKey: ReadonlyMap<string, EsignFieldRead>,
): string {
  return attrs.label || fieldsByKey.get(attrs.key)?.label || attrs.key;
}

/** The Insert menu: fields by group, in the server's order; empty groups dropped. */
export function groupFields(
  fields: readonly EsignFieldRead[],
): { group: EsignFieldGroup; label: string; fields: EsignFieldRead[] }[] {
  const byKey = new Map(fields.map((field) => [field.key, field]));
  return ESIGN_FIELD_GROUPS.map((group) => ({
    group,
    label: ESIGN_FIELD_GROUP_LABEL[group],
    fields: fields.filter((field) => fieldGroupOf(field.key, byKey) === group),
  })).filter((section) => section.fields.length > 0);
}
