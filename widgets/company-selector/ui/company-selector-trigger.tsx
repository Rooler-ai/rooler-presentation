"use client";

import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/cn";
import { getInitials } from "@/shared/lib/format";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/components/avatar";
import { IconBuilding07, IconChevronSelectorVertical } from "@/shared/ui/icons";

import type { SelectorCompany } from "../lib/selection-label";

/** A company's mark: the logo, else initials; the building glyph stands for every company. */
export const CompanyMark = ({
  company,
  className,
}: {
  company: SelectorCompany | null;
  className?: string;
}) =>
  company ? (
    <Avatar className={cn("size-6 border border-line", className)}>
      {company.logo_url ? (
        <AvatarImage src={company.logo_url} alt="" className="object-cover" />
      ) : null}
      <AvatarFallback className="bg-surface-secondary text-[10px] font-semibold text-label-secondary">
        {getInitials(company.name)}
      </AvatarFallback>
    </Avatar>
  ) : (
    <IconBuilding07 className={cn("size-5 shrink-0 text-label-tertiary", className)} aria-hidden />
  );

/** The sidebar's 28px square tile (Figma 6072:93415: 8px corners). */
const TILE_CLASS = "size-7 shrink-0 rounded-[8px] border border-line bg-surface";

/**
 * What leads the row: one company's logo; for several, their logos stacked
 * (three at most, each overlapping the last); for all, the organization's own
 * mark, passed in by the host — every company IS the organization.
 */
export const SelectionMarks = ({
  rows,
  allMark,
}: {
  rows: readonly SelectorCompany[];
  allMark?: React.ReactNode;
}) => {
  if (rows.length === 0) {
    return (
      allMark ?? (
        <span className={cn(TILE_CLASS, "flex items-center justify-center")}>
          <IconBuilding07 className="size-4 text-label-tertiary" aria-hidden />
        </span>
      )
    );
  }
  const shown = rows.slice(0, 3);
  return (
    <span className="flex shrink-0 items-center">
      {shown.map((company, i) => (
        <CompanyMark
          key={company.uuid}
          company={company}
          className={cn(TILE_CLASS, "ring-2 ring-sidebar", i > 0 && "-ml-3.5")}
        />
      ))}
    </span>
  );
};

/** The row under the wordmark (Figma 6072:93415, drawn 54px; 55 here to meet the page header): marks + name, the selector glyph on the right. */
const ROW_CLASS =
  // 55px as the section page header beside it, so the two rules meet.
  "flex h-[55px] w-full shrink-0 items-center gap-2 border-b border-border px-5 text-left";

interface SidebarCompanyTriggerProps extends ComponentProps<"button"> {
  label: string;
  marks: React.ReactNode;
}

/**
 * The picker's trigger in the sidebar: the whole row is the button (the `ref`
 * and `data-state` come from `PopoverTrigger asChild`), so the popover
 * anchors under it and returns focus to it on close.
 */
export const SidebarCompanyTrigger = ({
  label,
  marks,
  className,
  ...props
}: SidebarCompanyTriggerProps) => (
  <button
    type="button"
    className={cn(
      ROW_CLASS,
      "cursor-pointer outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sidebar-ring data-[state=open]:bg-sidebar-accent",
      className,
    )}
    {...props}
  >
    {marks}
    <span className="min-w-0 flex-1 truncate text-sm/[22px] font-medium text-label">{label}</span>
    <IconChevronSelectorVertical className="size-4 shrink-0 text-label-secondary" aria-hidden />
  </button>
);

/** A one-company organization: the company as a plain row — there is nothing to choose. */
export const SidebarCompanyStatic = ({ company }: { company: SelectorCompany }) => (
  <div className={ROW_CLASS} title={company.name}>
    <CompanyMark company={company} className={TILE_CLASS} />
    <span className="min-w-0 flex-1 truncate text-sm/[22px] font-medium text-label">
      {company.name}
    </span>
  </div>
);

/**
 * A page toolbar's trigger (the analytics header): the lead company's mark,
 * the selection's words and the selector glyph in a 32px outline pill, the
 * shape of the period picker beside it. The sidebar's selector is out of
 * sight once the rail is collapsed, and a page whose every figure depends on
 * the selection shows it where the figures are.
 */
export const ToolbarCompanyTrigger = ({
  label,
  lead,
  className,
  ...props
}: ComponentProps<"button"> & { label: string; lead: SelectorCompany | null }) => (
  <button
    type="button"
    className={cn(
      "inline-flex h-8 max-w-[260px] cursor-pointer items-center gap-2 rounded-md border border-line bg-surface px-3 text-sm font-medium text-label outline-none transition-colors hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-surface-secondary",
      className,
    )}
    {...props}
  >
    <CompanyMark company={lead} className="size-5" />
    <span className="min-w-0 truncate">{label}</span>
    <IconChevronSelectorVertical className="size-4 shrink-0 text-label-secondary" aria-hidden />
  </button>
);

/** The collapsed rail's trigger: the marks alone in a 44px button. */
export const RailCompanyTrigger = ({
  marks,
  className,
  ...props
}: ComponentProps<"button"> & { marks: React.ReactNode }) => (
  <button
    type="button"
    className={cn(
      "flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring data-[state=open]:bg-sidebar-accent",
      className,
    )}
    {...props}
  >
    {marks}
  </button>
);
