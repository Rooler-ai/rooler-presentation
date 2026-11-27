/**
 * Template catalog entity — read primitives for the available template list.
 * Used by `features/company` to drive template-binding UI.
 */
export {
  useTemplateCatalogQuery,
  useTemplateCatalogItemQuery,
} from "./hooks/use-template-catalog-query";
export { templateCatalogApi, type TemplateCatalogListParams } from "./api/template-catalog";
export { templateCatalogKeys } from "./api/query-keys";
