import {
  templatesCatalogListTemplateCatalog,
  templatesCatalogGetTemplate,
} from "@/shared/api/generated/templates-catalog/templates-catalog";
import type {
  TemplateCategory,
  PageTemplateRead,
  TemplateRead,
} from "@/shared/api/generated/models";

/**
 * Feature-level list params (flat keys), kept stable for hook/UI callers.
 * Bridged to the generated `filter[...]` query string by the wrapper.
 */
export type TemplateCatalogListParams = {
  search?: string | null;
  category?: TemplateCategory | null;
  type?: string | null;
};

const listTemplateCatalog = async (
  params: TemplateCatalogListParams = {},
): Promise<PageTemplateRead> => {
  return templatesCatalogListTemplateCatalog(params as never);
};

const getTemplateCatalogItem = async (template_uuid: string): Promise<TemplateRead> => {
  return templatesCatalogGetTemplate(template_uuid);
};

export const templateCatalogApi = {
  listTemplateCatalog,
  getTemplateCatalogItem,
};
