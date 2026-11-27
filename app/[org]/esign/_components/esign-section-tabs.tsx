"use client";

import { usePathname, useSearchParams } from "next/navigation";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { appRelativePathname } from "@/shared/tenancy";
import { PageHeaderTabs } from "@/shared/ui";
import { IconFile06, IconFolder, IconSend01 } from "@/shared/ui/icons";
import type { SectionRouteTab } from "@/shared/ui/section-route-tabs";

const BASE = "/esign";
const SETTINGS = `${BASE}/settings`;

/**
 * The section's tabs (Figma 6431:114738), the page header's tab row
 * (`SectionPageHeader tabs`): Submitted · Packages · Documents.
 * Submitted is what went out — the packages (`/esign`) and their documents
 * (`/esign/documents`). Packages and Documents are what gets sent, built in
 * Rooler: until their own frames come they open the Settings views
 * (`/esign/settings?view=packages|documents`, `signature:send` only).
 */
export function EsignSectionTabs() {
  // App-relative: the org segment is stripped so the `/esign…` hrefs compare.
  const pathname = appRelativePathname(usePathname());
  const view = useSearchParams().get("view");
  const canSend = useCan(PERMISSIONS.SIGNATURE_SEND);

  const tabs: SectionRouteTab[] = [
    { href: BASE, label: "Submitted", icon: IconSend01 },
    ...(canSend
      ? [
          { href: `${SETTINGS}?view=packages`, label: "Packages", icon: IconFolder },
          { href: `${SETTINGS}?view=documents`, label: "Documents", icon: IconFile06 },
        ]
      : []),
  ];
  // Settings opens on its documents view when no `view` is asked for.
  const activeHref = pathname.startsWith(SETTINGS)
    ? `${SETTINGS}?view=${view === "packages" ? "packages" : "documents"}`
    : BASE;

  return <PageHeaderTabs label="E-sign sections" tabs={tabs} activeHref={activeHref} />;
}
