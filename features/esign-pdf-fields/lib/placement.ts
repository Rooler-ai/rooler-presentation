import type { EsignFormSaved } from "@/shared/api/generated/models";

/**
 * One field placed on an imported PDF, as `PUT /esign/forms/{uuid}` takes it:
 * `page` is 1-based; `x`, `y`, `width`, `height` are percent of the page from
 * its top-left corner (docs/guides/esign/handoff.md "Importing a PDF").
 * A `type`, not an interface, so it fits the payload's index-signature items.
 */
export type PdfPlacement = {
  field: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
  required?: boolean;
};

/** A box in percent of its page. */
export type PercentRect = Pick<PdfPlacement, "x" | "y" | "width" | "height">;

/** A page's size in any one unit (CSS pixels on screen, PDF points at scale 1). */
export type PageSize = { width: number; height: number };

/** The smallest box a resize leaves, in percent of the page. */
export const MIN_BOX_PERCENT = 1;

/** The backend keeps three decimals. */
export const roundPercent = (value: number) => Math.round(value * 1000) / 1000;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/**
 * `form.placements` (typed as loose objects) → placements; an entry missing
 * its field, page or box is dropped.
 */
export function parsePlacements(raw: readonly unknown[] | null | undefined): PdfPlacement[] {
  const out: PdfPlacement[] = [];
  for (const item of raw ?? []) {
    if (!item || typeof item !== "object") continue;
    const p = item as Record<string, unknown>;
    if (typeof p.field !== "string" || !p.field) continue;
    if (![p.page, p.x, p.y, p.width, p.height].every(isNumber)) continue;
    const placement: PdfPlacement = {
      field: p.field,
      page: Math.trunc(p.page as number),
      x: p.x as number,
      y: p.y as number,
      width: p.width as number,
      height: p.height as number,
    };
    if (typeof p.label === "string" && p.label.trim()) placement.label = p.label;
    if (typeof p.required === "boolean") placement.required = p.required;
    out.push(placement);
  }
  return out;
}

/** Keeps a box inside its page and at least {@link MIN_BOX_PERCENT} on each side. */
export function clampRect(rect: PercentRect): PercentRect {
  const width = clamp(rect.width, MIN_BOX_PERCENT, 100);
  const height = clamp(rect.height, MIN_BOX_PERCENT, 100);
  return {
    x: roundPercent(clamp(rect.x, 0, 100 - width)),
    y: roundPercent(clamp(rect.y, 0, 100 - height)),
    width: roundPercent(width),
    height: roundPercent(height),
  };
}

/** A length on the page (pixels) → percent of the page's `total` length. */
export const toPercent = (px: number, total: number) => (total > 0 ? (px / total) * 100 : 0);

/** Percent of the page's `total` length → pixels. */
export const toPixels = (percent: number, total: number) => (percent / 100) * total;

/** A box in pixels from the page's top-left → percent of the page (not clamped). */
export function pxRectToPercent(
  rect: { left: number; top: number; width: number; height: number },
  page: PageSize,
): PercentRect {
  return {
    x: roundPercent(toPercent(rect.left, page.width)),
    y: roundPercent(toPercent(rect.top, page.height)),
    width: roundPercent(toPercent(rect.width, page.width)),
    height: roundPercent(toPercent(rect.height, page.height)),
  };
}

/** A box in percent → pixels on a page of `page` size. */
export function percentRectToPx(rect: PercentRect, page: PageSize) {
  return {
    left: toPixels(rect.x, page.width),
    top: toPixels(rect.y, page.height),
    width: toPixels(rect.width, page.width),
    height: toPixels(rect.height, page.height),
  };
}

/** Moves a box by a pixel delta on a page of `page` pixels, kept on the page. */
export function moveRect(
  rect: PercentRect,
  delta: { dx: number; dy: number },
  page: PageSize,
): PercentRect {
  return clampRect({
    ...rect,
    x: rect.x + toPercent(delta.dx, page.width),
    y: rect.y + toPercent(delta.dy, page.height),
  });
}

/** Grows (or shrinks) a box from its bottom-right corner by a pixel delta, kept on the page. */
export function resizeRect(
  rect: PercentRect,
  delta: { dx: number; dy: number },
  page: PageSize,
): PercentRect {
  const width = clamp(rect.width + toPercent(delta.dx, page.width), MIN_BOX_PERCENT, 100 - rect.x);
  const height = clamp(
    rect.height + toPercent(delta.dy, page.height),
    MIN_BOX_PERCENT,
    100 - rect.y,
  );
  return clampRect({ ...rect, width, height });
}

/**
 * A new box's size in inches, per Documenso field type (`EsignFieldRead.type`)
 * — the sizes the backend gives the same fields in a typed document.
 */
const FIELD_INCHES: Record<string, { width: number; height: number }> = {
  SIGNATURE: { width: 2.6, height: 0.5 },
  INITIALS: { width: 0.7, height: 0.35 },
  DATE: { width: 1.4, height: 0.26 },
  NAME: { width: 2.4, height: 0.26 },
  TEXT: { width: 2.0, height: 0.26 },
  NUMBER: { width: 1.0, height: 0.26 },
  CHECKBOX: { width: 0.2, height: 0.2 },
};

const POINTS_PER_INCH = 72;

/** A new box's size in percent of a page measured in PDF points (scale 1). */
export function defaultFieldSize(type: string, pagePoints: PageSize): PageSize {
  const inches = FIELD_INCHES[type.toUpperCase()] ?? FIELD_INCHES.TEXT!;
  return {
    width: toPercent(inches.width * POINTS_PER_INCH, pagePoints.width),
    height: toPercent(inches.height * POINTS_PER_INCH, pagePoints.height),
  };
}

/**
 * A new placement of `field` on `page`, centred on the point (percent of the
 * page) where it was dropped or clicked, kept on the page.
 */
export function placeField(
  { field, type }: { field: string; type: string },
  page: number,
  at: { x: number; y: number },
  pagePoints: PageSize,
): PdfPlacement {
  const size = defaultFieldSize(type, pagePoints);
  return {
    field,
    page,
    ...clampRect({
      x: at.x - size.width / 2,
      y: at.y - size.height / 2,
      width: size.width,
      height: size.height,
    }),
  };
}

/** Until one is placed the document `needs_fields` and can't go in a package. */
export const DRIVER_SIGNATURE_FIELD = "driver_signature";

export const hasDriverSignature = (placements: readonly PdfPlacement[]) =>
  placements.some((p) => p.field === DRIVER_SIGNATURE_FIELD);

/**
 * The `placements` body: a label only where the field takes one and it isn't
 * blank; `required` only when the user set it (the backend defaults it per field).
 */
export function toPlacementsPayload(
  placements: readonly PdfPlacement[],
  takesLabel: (field: string) => boolean,
): PdfPlacement[] {
  return placements.map(({ label, required, ...rest }) => {
    const item: PdfPlacement = { ...rest };
    const trimmed = label?.trim();
    if (trimmed && takesLabel(rest.field)) item.label = trimmed;
    if (required !== undefined) item.required = required;
    return item;
  });
}

/** Driver fields the driver may leave empty, unless marked required (the backend's defaults). */
const OPTIONAL_TYPES = new Set(["TEXT", "NUMBER", "CHECKBOX"]);

/** Whether a field is required when the placement doesn't say. */
export const defaultRequired = (type: string) => !OPTIONAL_TYPES.has(type.toUpperCase());

/** The toast after a save or a PDF replace: the packages rebuilt with the new version. */
export function savedToastText(saved: EsignFormSaved, what: "fields" | "pdf"): string {
  const head = what === "pdf" ? "PDF replaced" : "Fields saved";
  const rebuilt = saved.rebuilt_packages ?? [];
  return rebuilt.length ? `${head}. Rebuilt ${rebuilt.join(", ")}.` : `${head}.`;
}

/** At most 15 MB, like the import (`POST /esign/forms/{uuid}/pdf`). */
export const MAX_PDF_BYTES = 15 * 1024 * 1024;

/** Why a picked file can't replace the PDF, or `null` when it can. */
export function pdfFileError(file: Pick<File, "name" | "type" | "size">): string | null {
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) return "Pick a PDF file.";
  if (file.size > MAX_PDF_BYTES) return "The PDF is larger than 15 MB.";
  return null;
}
