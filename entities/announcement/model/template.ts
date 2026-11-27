/** Where an announcement sits on the screen. */
export const ANNOUNCEMENT_PLACEMENTS = ["banner", "corner", "modal"] as const;
export type AnnouncementPlacement = (typeof ANNOUNCEMENT_PLACEMENTS)[number];

export const isAnnouncementPlacement = (value: string): value is AnnouncementPlacement =>
  (ANNOUNCEMENT_PLACEMENTS as readonly string[]).includes(value);

/**
 * The templates this build can draw (`GET /announcements/templates`). A key the
 * backend adds later is not drawn until its design ships here.
 */
export const TEMPLATE_KEYS = ["notice", "image_top", "image_side"] as const;
export type TemplateKey = (typeof TEMPLATE_KEYS)[number];

export const isKnownTemplateKey = (value: string): value is TemplateKey =>
  (TEMPLATE_KEYS as readonly string[]).includes(value);

/** Which containers each template is designed for — the backend's catalog, mirrored. */
export const TEMPLATE_PLACEMENTS: Readonly<Record<TemplateKey, readonly AnnouncementPlacement[]>> =
  {
    notice: ["banner", "corner", "modal"],
    image_top: ["modal", "corner"],
    image_side: ["modal"],
  };

/** `true` when the template is known and drawn for that container. */
export const templateFitsPlacement = (key: string, placement: string): boolean =>
  isKnownTemplateKey(key) &&
  isAnnouncementPlacement(placement) &&
  TEMPLATE_PLACEMENTS[key].includes(placement);

/** The templates that carry an image (`image_url` is required for them). */
export const templateHasImage = (key: TemplateKey): boolean => key !== "notice";

/** An image is loaded only from an address written out as `https://…`. */
export const isHttpsImageUrl = (value: string | null | undefined): value is string => {
  if (typeof value !== "string" || !/^https:\/\//i.test(value.trim())) return false;
  try {
    return new URL(value.trim()).protocol === "https:";
  } catch {
    return false;
  }
};

/**
 * Container widths, px. The banner and the corner are the same for HTML and
 * templates; a template modal's width depends on its layout (an HTML modal
 * takes its width from the content, at most `htmlModalMax`).
 */
export const ANNOUNCEMENT_WIDTHS = {
  banner: 640,
  corner: 360,
  modal: { notice: 480, image_top: 480, image_side: 800 } satisfies Record<TemplateKey, number>,
  htmlModalMax: 1120,
} as const;
