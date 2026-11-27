import type { ElementType } from "react";

import {
  COMPANY_SETTINGS_SECTION_PERMISSIONS,
  type CompanySettingsSectionSlug,
  type Permission,
} from "@/shared/rbac";

const ADMINISTRATION_PATH = "/company-settings";

/** The part of the Administration rail's list the search reads. */
type RailSection = {
  title: string;
  items: readonly { slug: CompanySettingsSectionSlug; label: string; icon: ElementType }[];
};

export type AdministrationPaletteItem = {
  label: string;
  icon: ElementType;
  tenantPath: string;
  requiredPermissions: Permission[];
  keywords: string[];
  searchOnly: true;
};

/**
 * Every Administration page as a search entry, read from the rail's own list
 * (`COMPANY_SETTINGS_NAV_SECTIONS`) — a page added to the rail is found by the
 * search without a second registry to keep up. Each answers to the page's own
 * read permission and is also found by its rail section ("safety", "hr").
 */
export const administrationPaletteItems = (
  sections: readonly RailSection[],
): AdministrationPaletteItem[] =>
  sections.flatMap((section) =>
    section.items.map((item) => ({
      label: item.label,
      icon: item.icon,
      tenantPath: `${ADMINISTRATION_PATH}/${item.slug}`,
      requiredPermissions: [...COMPANY_SETTINGS_SECTION_PERMISSIONS[item.slug]],
      keywords: [section.title, "settings"],
      searchOnly: true as const,
    })),
  );
