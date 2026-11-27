import type { ElementType, ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { DetailPageHeader } from "@/shared/ui/detail-page-header";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { PageHeaderTabs, PageHeaderTabsSkeleton } from "@/shared/ui/page-header-tabs";

/**
 * A Safety record page's frame (claim, inspection, crash, dispute): the page
 * header — its tabs inside it, so the title row is 60px and there is no rule
 * (Figma 6072:93415) — then whatever the page stacks under it on the
 * secondary background, which shows through the 4px gaps between the white
 * panels (the first panel's `pt-1` is the gap under the header).
 */
export function SafetyRecordFrame({
  title,
  backHref,
  onBack,
  status,
  actions,
  tabs,
  children,
}: {
  title: string;
  backHref?: string;
  onBack?: () => void;
  /** A chip beside the title — the claim's "No contact in 20 days" while it is overdue. */
  status?: ReactNode;
  actions?: ReactNode;
  /** `SafetyRecordTabs` (or its skeleton); the claim puts its stage stepper before them. */
  tabs?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary">
      <DetailPageHeader
        title={title}
        backHref={backHref}
        onBack={onBack}
        statusSlot={status}
        tabs={tabs}
      >
        {actions}
      </DetailPageHeader>
      {children}
    </div>
  );
}

export interface SafetyRecordTab<T extends string> {
  value: T;
  label: string;
  icon: ElementType;
  /** The count chip right of the label (the file's Records · Activity); none while undefined. */
  count?: number;
}

/**
 * The record's tab row (Main · Activity · Tasks · Documents), each tab a
 * `?tab=` link — the page header's `tabs` (`SafetyRecordFrame tabs`).
 */
export function SafetyRecordTabs<T extends string>({
  label,
  tabs,
  active,
  tabHref,
}: {
  /** Names the row for screen readers ("Claim sections"). */
  label: string;
  tabs: readonly SafetyRecordTab<T>[];
  active: T;
  tabHref: (tab: T) => string;
}) {
  return (
    <PageHeaderTabs
      label={label}
      tabs={tabs.map((tab) => ({
        href: tabHref(tab.value),
        label: tab.label,
        icon: tab.icon,
        count: tab.count,
      }))}
      activeHref={tabHref(active)}
    />
  );
}

/** The tab row while the record loads, at its real height. */
export function SafetyRecordTabsSkeleton({ count }: { count: number }) {
  return <PageHeaderTabsSkeleton count={count} />;
}

/** The 412px rail's stack: white cards 4px apart, the last one running to the bottom. */
export function SafetyRecordRail({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-1 xl:min-h-full">{children}</div>;
}

/**
 * One white rail card (the card draws its own padding) with its own error
 * boundary, so a failed card leaves the rest of the rail up; `grow` runs the
 * last one to the bottom of the rail, as in Figma.
 */
export function SafetyRecordRailCard({
  name,
  grow = false,
  children,
}: {
  /** The error boundary's name ("claim-details"). */
  name: string;
  grow?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col bg-surface", grow && "flex-1")}>
      <ReportingBoundary name={name} variant="compact" fallbackClassName="m-3">
        {children}
      </ReportingBoundary>
    </div>
  );
}

/** The rail while the record loads: one card per entry, with that many row bars. */
export function SafetyRecordRailSkeleton({ rows }: { rows: readonly number[] }) {
  return (
    <SafetyRecordRail>
      {rows.map((count, card) => (
        <div
          key={card}
          className={cn(
            "flex flex-col gap-3 bg-surface px-4 py-3",
            card === rows.length - 1 && "flex-1",
          )}
        >
          <Skeleton className="h-5 w-28" />
          <div className="flex flex-col gap-2.5">
            {Array.from({ length: count }, (_, row) => (
              <Skeleton key={row} className="h-3.5 w-3/4" />
            ))}
          </div>
        </div>
      ))}
    </SafetyRecordRail>
  );
}
