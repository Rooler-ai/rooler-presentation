"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";

import { useEsignRealtime } from "@/entities/esign";
import { PERMISSIONS, RequirePermissions } from "@/shared/rbac";

import { EsignSectionTabs } from "./_components/esign-section-tabs";
import { EsignStatCards } from "./_components/esign-stat-cards";
import { appRelativePathname, useScopeKey } from "@/shared/tenancy";
import { PageHeaderTabsSkeleton } from "@/shared/ui";
import { SectionPage, SectionPageHeader } from "@/shared/ui/section-page";

function EsignChrome({ children }: { children: React.ReactNode }) {
  // App-relative: the org segment is stripped so the `/esign…` hrefs compare.
  const pathname = appRelativePathname(usePathname());
  useEsignRealtime();

  // A document page (`/esign/settings/documents/{uuid}`) is a full-page
  // editor with its own header: no strip, stats or tabs.
  if (pathname.startsWith("/esign/settings/documents/")) return children;

  return (
    <SectionPage>
      {/* The page header standard (docs/guides/detail-view-standard.md, the
          user 2026-11-05): the title row, the four stat cards (Figma
          6431:113560) and the section's tabs (6431:114738) in one white block
          with no rule, then 4px of the secondary background, then the view in
          one white panel. Sending lives on the Documents and Packages tabs
          (user, 2026-11-04): no header button. */}
      <SectionPageHeader
        title="E-sign"
        tabs={
          <>
            <div className="px-3 pb-3">
              <EsignStatCards />
            </div>
            <Suspense fallback={<PageHeaderTabsSkeleton count={3} />}>
              <EsignSectionTabs />
            </Suspense>
          </>
        }
      />

      {/* The grids draw their own toolbar row (no inset of its own), so the panel pads the top too. */}
      <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary pt-1">
        <div className="flex min-h-0 flex-1 flex-col bg-surface px-3 pt-3 pb-3">{children}</div>
      </div>
    </SectionPage>
  );
}

/**
 * The E-sign section (docs/guides/esign/handoff.md; Figma 6431:113553, plan
 * docs/tasks/esign-redesign.md): the page header — the title, the four stat
 * cards and the tab row (Submitted · Packages · Documents) in one block —
 * plus the section's realtime refetch. A Documenso connection problem isn't shown here (user,
 * 2026-11-04); the lists' own errors say what failed.
 * Needs `signature:read`; Packages and Documents (Settings) also guard
 * `signature:send`.
 */
export default function EsignLayout({ children }: { children: React.ReactNode }) {
  const scopeKey = useScopeKey();
  return (
    <RequirePermissions permissions={[PERMISSIONS.SIGNATURE_READ]}>
      {scopeKey ? <EsignChrome>{children}</EsignChrome> : children}
    </RequirePermissions>
  );
}
