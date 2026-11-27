"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import {
  COMPANY_SETTINGS_SECTION_PERMISSIONS,
  resolveCompanySettingsPath,
  hasAnyPermission,
  usePermissions,
} from "@/shared/rbac";
import { useSingleCompanyId } from "@/shared/tenancy";
import { SettingsShell } from "@/shared/ui/settings-page";

import {
  COMPANY_SETTINGS_NAV_SECTIONS,
  isCompanySettingsSection,
  type CompanySettingsSectionValue,
} from "../model/nav-sections";

export { isCompanySettingsSection, type CompanySettingsSectionValue };

/** The rail's lock on a per-company page while the selection is not one company. */
export const COMPANY_HINT = "Pick one company";

export type CompanySettingsShellProps = {
  children: ReactNode;
};

/**
 * Administration: the shared settings frame (`SettingsShell`) over the pages this
 * member may read. Per-company pages carry the "Pick one company" lock while the
 * selection is not one company.
 */
export const CompanySettingsShell = ({ children }: CompanySettingsShellProps) => {
  const pathname = usePathname();
  const granted = usePermissions();
  // Per-company sections are hinted while the selection is not one company.
  const needsCompany = useSingleCompanyId() === null;
  // Pages the user can't read drop out of the nav (hide, never disable), and a
  // section left with no pages drops with them; the sub-page guards
  // (`COMPANY_SETTINGS_SECTION_PERMISSIONS`) still hold for deep links.
  const navSections = COMPANY_SETTINGS_NAV_SECTIONS.map((section) => ({
    title: section.title,
    items: section.items
      .filter((item) => hasAnyPermission(granted, COMPANY_SETTINGS_SECTION_PERMISSIONS[item.slug]))
      .map(({ singleCompany, ...item }) => ({
        ...item,
        lockedHint: singleCompany && needsCompany ? COMPANY_HINT : undefined,
      })),
  })).filter((section) => section.items.length > 0);

  const segments = pathname.split("/").filter(Boolean);
  const csIdx = segments.indexOf("company-settings");
  const rawSection = csIdx >= 0 ? segments[csIdx + 1] : undefined;
  // On the bare `/company-settings` index (it forwards to the first readable
  // section) highlight that section — the one the redirect is about to open —
  // so the rail does not flash another entry first. Nothing until permissions
  // resolve.
  const landingSection = resolveCompanySettingsPath(granted)?.split("/").pop();
  const activeSection: CompanySettingsSectionValue | undefined = isCompanySettingsSection(
    rawSection,
  )
    ? rawSection
    : isCompanySettingsSection(landingSection) && granted !== undefined
      ? landingSection
      : undefined;

  return (
    <SettingsShell
      title="Administration"
      sections={navSections}
      activeSlug={activeSection}
      // App-relative: `ScopedLink` and the scoped router add the organization and the selection.
      baseHref="/company-settings"
      navLabel="Company settings sections"
    >
      {children}
    </SettingsShell>
  );
};
