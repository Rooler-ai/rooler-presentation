/**
 * Templates entity — PDF preview layouts registry (by template UUID).
 * Import from `@entities/templates` only; avoid deep imports.
 */
export { getTemplateRegistryItem } from "./model";
export { resolveTemplateUi } from "./ui/resolve-template-ui";
export type {
  TemplatePreviewProps,
  TemplateSettingsFormProps,
  UnknownTemplateRegistryItem,
} from "./model";

