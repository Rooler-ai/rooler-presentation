"use client";

import Image from "next/image";

import { useMe } from "@/entities/user";
import { cn } from "@/shared/lib/cn";
import { useOrgOptional } from "@/shared/tenancy";
import { useSidebar } from "@/shared/ui/components/sidebar";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconChevronDown, IconLayoutLeft } from "@/shared/ui/icons";
import { CompanySelector } from "@/widgets/company-selector";
import { OrgAvatar, OrgSwitcher, useCanSwitchOrganization } from "@/widgets/org-switcher";

import { RAIL_BAND_CLASS } from "../lib/nav-styles";

/** The organization as the context names it: routing fields + the logo (backend 34d46696). */
const useOrganizationIdentity = () => {
  const org = useOrgOptional();
  const { organization } = useMe();
  if (!org) return null;
  const logoUrl = organization?.uuid === org.uuid ? organization.logo_url : null;
  return { name: org.name, logoUrl };
};

/**
 * Over the company list: the organization the companies belong to, and — with
 * another organization to go to — its switcher (GitHub-style: the identity you
 * are in opens the list). A single-holding customer sees the name alone.
 */
const OrganizationHeader = () => {
  const identity = useOrganizationIdentity();
  const canSwitch = useCanSwitchOrganization();
  if (!identity) return null;

  const body = (
    <>
      <OrgAvatar name={identity.name} logoUrl={identity.logoUrl} className="size-6" />
      <span className="grid min-w-0 flex-1 text-left">
        <span className="text-[11px]/4 font-medium text-label-tertiary">Organization</span>
        <span className="truncate text-sm/5 font-medium text-label">{identity.name}</span>
      </span>
    </>
  );
  const frame = "flex w-full items-center gap-2.5 border-b border-line px-3 py-2.5";

  if (!canSwitch) return <div className={frame}>{body}</div>;

  return (
    <OrgSwitcher align="start" side="right" contentClassName="min-w-64">
      <button
        type="button"
        aria-label={`Organization: ${identity.name}. Switch organization`}
        className={cn(
          frame,
          "cursor-pointer outline-none transition-colors hover:bg-surface-secondary focus-visible:bg-surface-secondary data-[state=open]:bg-surface-secondary",
        )}
      >
        {body}
        <span className="flex shrink-0 items-center gap-0.5 text-xs/4 font-medium text-primary">
          Switch
          <IconChevronDown className="size-3.5 -rotate-90" aria-hidden />
        </span>
      </button>
    </OrgSwitcher>
  );
};

/** "All companies" is the organization itself: its mark in the 28px tile. */
const OrganizationMark = () => {
  const identity = useOrganizationIdentity();
  if (!identity) return null;
  return (
    <OrgAvatar
      name={identity.name}
      logoUrl={identity.logoUrl}
      className="size-7 shrink-0 rounded-[8px] border border-line"
    />
  );
};

/**
 * Product wordmark + collapse control, with the company selection beneath (Figma
 * 6072:93415). Expanded, the wordmark and the toggle share one 65px strip and the
 * 54px company row hangs under it; its popover leads with the organization and its
 * switcher. Collapsed, the toggle moves out to the top bar (Figma 85:4369), the rail
 * leads with the "R" mark and the selection is a band of its own — its marks alone.
 */
export const SidebarBrandRow = () => {
  const { state, isMobile, toggleSidebar } = useSidebar();
  const isRail = state === "collapsed" && !isMobile;
  const allMark = <OrganizationMark />;
  const header = <OrganizationHeader />;

  if (isRail) {
    // Figma draws the mark at 22×26, which reads as lost in the 68px band once the
    // wordmark is gone. Scaled up to carry the row; ratio is the artwork's own 22:26.
    return (
      <>
        <div className={cn(RAIL_BAND_CLASS, "px-4")}>
          <Image src="/logos/rooler-mark.svg" alt="Rooler" width={30} height={35} priority />
        </div>
        {/* 55px, not the 65px band: this row sits beside the page header
            (`h-[55px]` on every section page), so their rules meet. */}
        <div className={cn(RAIL_BAND_CLASS, "h-[55px] px-0")}>
          <ReportingBoundary name="company-selector" variant="compact" fallbackClassName="h-11">
            <CompanySelector variant="rail" allMark={allMark} header={header} />
          </ReportingBoundary>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="flex h-[65px] shrink-0 items-center justify-between border-b border-border pl-6 pr-4">
        <Image src="/logos/rooler-wordmark.svg" alt="Rooler" width={92} height={26} priority />
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Toggle sidebar"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg text-label-secondary outline-none transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <IconLayoutLeft className="size-5" />
        </button>
      </div>
      {/* Its own boundary: a crash there must not take the navigation with it. */}
      <ReportingBoundary name="company-selector" variant="compact" fallbackClassName="h-[55px]">
        <CompanySelector variant="sidebar" allMark={allMark} header={header} />
      </ReportingBoundary>
    </>
  );
};
