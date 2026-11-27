import type { UnknownTemplateRegistryItem } from "./template-registry";

/** Manual UUID overrides (rare); primary path is `resolveTemplateUi` in `entities/templates/ui`. */
const REGISTRY: Record<string, UnknownTemplateRegistryItem> = {};

export const getTemplateRegistryItem = (
  templateUuid: string | null,
): UnknownTemplateRegistryItem | null => {
  if (!templateUuid) return null;
  return REGISTRY[templateUuid] ?? null;
};
