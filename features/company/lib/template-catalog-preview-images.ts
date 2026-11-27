import type { TemplateRead } from "@/shared/api/generated/models";

/**
 * Static catalog thumbnails under `public/template-catalog-previews/`.
 * Replace SVG/WebP files when layouts change; extend map when new catalog names ship.
 */
const PREVIEW_SRC_BY_CATALOG_NAME: Readonly<Record<string, string>> = {
  invoice_1: "/template-catalog-previews/invoice_1.svg",
  invoice_2: "/template-catalog-previews/invoice_2.svg",
  invoice_3: "/template-catalog-previews/invoice_3.svg",
  statement_1: "/template-catalog-previews/statement_1.svg",
  statement_2: "/template-catalog-previews/statement_2.svg",
  statement_3: "/template-catalog-previews/statement_3.svg",
  bill_1: "/template-catalog-previews/bill_1.svg",
  bill_2: "/template-catalog-previews/bill_2.svg",
  bill_3: "/template-catalog-previews/bill_3.svg",
};

export const getCatalogPreviewImageSrc = (template: TemplateRead): string | null =>
  PREVIEW_SRC_BY_CATALOG_NAME[template.name] ?? null;
