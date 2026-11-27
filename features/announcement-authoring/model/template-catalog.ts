import {
  ANNOUNCEMENT_PLACEMENTS,
  isKnownTemplateKey,
  templateFitsPlacement,
  templateHasImage,
  type AnnouncementPlacement,
} from "@/entities/announcement";
import type { AnnouncementTemplateCatalog } from "@/shared/api/generated/models";

export { ANNOUNCEMENT_PLACEMENTS, type AnnouncementPlacement };

/**
 * The template catalog (`GET /announcements/templates`) read into what the
 * form needs: each key's placements and, per field, `required` / `max_length`.
 * `fields` is typed `{[field]: unknown}` in the spec, so every entry is parsed
 * defensively; a field the form does not know is ignored (a new key with new
 * fields needs its design shipped first). Only the keys this build draws
 * (`@/entities/announcement`) are offered, in the placements both the catalog
 * and the card allow — the reader skips anything else. Pure — tested by path.
 */

export const TEMPLATE_FIELD_NAMES = [
  "title",
  "body",
  "image_url",
  "primary_action",
  "dismiss_label",
] as const;
export type TemplateFieldName = (typeof TEMPLATE_FIELD_NAMES)[number];

export type TemplateFieldRule = { required: boolean; maxLength: number | null };

export type TemplateKind = {
  key: string;
  placements: AnnouncementPlacement[];
  fields: Partial<Record<TemplateFieldName, TemplateFieldRule>>;
};

const parseRule = (raw: unknown): TemplateFieldRule | null => {
  if (typeof raw !== "object" || raw === null) return null;
  const { required, max_length: maxLength } = raw as Record<string, unknown>;
  return {
    required: required === true,
    maxLength:
      typeof maxLength === "number" && Number.isFinite(maxLength) && maxLength > 0
        ? Math.floor(maxLength)
        : null,
  };
};

/** The catalog's keys, in the backend's order; a key without a known placement is dropped. */
export function parseTemplateCatalog(
  catalog: AnnouncementTemplateCatalog | null | undefined,
): TemplateKind[] {
  return (catalog?.items ?? []).flatMap((item) => {
    if (typeof item?.key !== "string" || !isKnownTemplateKey(item.key)) return [];
    const key = item.key;
    const placements = (item.placements ?? []).filter(
      (placement): placement is AnnouncementPlacement => templateFitsPlacement(key, placement),
    );
    if (placements.length === 0) return [];
    const rawFields = (item.fields ?? {}) as Record<string, unknown>;
    const fields: TemplateKind["fields"] = {};
    for (const name of TEMPLATE_FIELD_NAMES) {
      const rule = parseRule(rawFields[name]);
      if (rule) fields[name] = rule;
    }
    // The reader skips an image template without an image: required whatever the catalog says.
    if (templateHasImage(key)) {
      fields.image_url = { required: true, maxLength: fields.image_url?.maxLength ?? null };
    }
    return [{ key: item.key, placements, fields }];
  });
}

export const findTemplateKind = (
  kinds: readonly TemplateKind[],
  key: string | null | undefined,
): TemplateKind | null => kinds.find((kind) => kind.key === key) ?? null;

/** The placement to keep when the key changes: the current one if the key allows it, else its first. */
export const placementForKind = (
  kind: TemplateKind | null,
  current: AnnouncementPlacement | "" | null | undefined,
): AnnouncementPlacement | "" => {
  if (!kind) return current ?? "";
  if (current && kind.placements.includes(current)) return current;
  return kind.placements[0] ?? "";
};

/** `href` of `primary_action` — the backend's own limit (the catalog's `max_length` is the label's). */
export const ACTION_HREF_MAX_LENGTH = 2048;
/** `image_url` when the catalog gives no `max_length`. */
export const IMAGE_URL_MAX_LENGTH = 2048;

/** Image upload (`POST /announcements/manage/images`). */
export const ANNOUNCEMENT_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const ANNOUNCEMENT_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
