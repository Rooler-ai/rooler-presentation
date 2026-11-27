"use client";

import { useMemo, type MouseEvent, type ReactNode } from "react";
import type { MeOrgContextResponse } from "@/shared/api/generated/models";
import { useAuthMeCache } from "@/shared/auth/auth-me-cache";
import { cn } from "@/shared/lib/cn";
import { getInitials } from "@/shared/lib/format";
import { companySelection, useSetCompanySelection } from "@/shared/tenancy";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/components/avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconBuilding07 } from "@/shared/ui/icons";

import { CompanyAvatar } from "../company-field";

/** What a row's `company` block looks like — `{uuid, name}` on every list read; a logo is optional. */
export interface CompanyBadgeCompany {
  readonly uuid: string;
  readonly name?: string | null;
  readonly logo_url?: string | null;
}

/**
 * What a `company: null` row means: a pool unit / an unassigned fuel or toll
 * row ("Unassigned"), or an organization-level row with no company at all —
 * voice, telephony, AI attention ("Organization").
 */
export type CompanyBadgeEmpty = "unassigned" | "organization";

export const COMPANY_BADGE_EMPTY_LABEL: Record<CompanyBadgeEmpty, string> = {
  unassigned: "Unassigned",
  organization: "Organization",
};

export interface CompanyBadgeProps {
  company: CompanyBadgeCompany | null | undefined;
  /** The label of a `null` company. Default `"unassigned"`. */
  empty?: CompanyBadgeEmpty;
  /**
   * Click narrows `?company=` to this company (the "click a facet to filter"
   * affordance; it also keeps the user on the row's company for a write).
   * Off by default — a cell inside a clickable row must opt in.
   */
  narrowOnClick?: boolean;
  /**
   * A 24px chip (the calendar card's chip language: 10px radius, line border,
   * surface) holding the logo (else initials), the name on hover — for a dense
   * card where a name would not fit. `null` renders nothing.
   */
  compact?: boolean;
  className?: string;
}

/**
 * The display row of a company: the row's own block, its missing name / logo
 * filled from the accessible companies (list reads carry `{uuid, name}` only —
 * the logo lives on `me.companies`). Pure, for tests.
 */
export const resolveCompanyBadge = (
  company: CompanyBadgeCompany | null | undefined,
  accessible: readonly CompanyBadgeCompany[] | undefined,
): { uuid: string; name: string; logo_url: string | null } | null => {
  if (!company?.uuid) return null;
  const id = company.uuid.toLowerCase();
  const known = accessible?.find((row) => row.uuid.toLowerCase() === id);
  return {
    uuid: company.uuid,
    name: company.name?.trim() || known?.name?.trim() || company.uuid,
    logo_url: company.logo_url ?? known?.logo_url ?? null,
  };
};

const BADGE_CLASS = "inline-flex max-w-full min-w-0 items-center gap-2 text-sm";

/**
 * A row's company: logo (else initials) + name; `null` reads "Unassigned" /
 * "Organization". Shown only where the selection spans several companies —
 * a list cell goes through `companyColumn` + `useShowCompanyColumn()`.
 */
export function CompanyBadge({
  company,
  empty = "unassigned",
  narrowOnClick = false,
  compact = false,
  className,
}: CompanyBadgeProps) {
  const me = useAuthMeCache<Pick<MeOrgContextResponse, "companies">>();
  const row = useMemo(() => resolveCompanyBadge(company, me?.companies), [company, me]);

  if (compact) {
    if (!row) return null;
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            className={cn(
              "inline-flex size-6 shrink-0 items-center justify-center rounded-[10px] border border-line bg-surface",
              className,
            )}
            aria-label={row.name}
          >
            {/* The chip draws the border; inside, the logo — or the initials
                alone, centred, with no box of their own. */}
            <Avatar className="size-4 rounded-sm">
              {row.logo_url ? (
                <AvatarImage src={row.logo_url} alt="" className="object-cover" />
              ) : null}
              <AvatarFallback className="bg-transparent text-[9px] leading-none font-semibold text-label-secondary">
                {getInitials(row.name)}
              </AvatarFallback>
            </Avatar>
          </span>
        </TooltipTrigger>
        <TooltipContent>{row.name}</TooltipContent>
      </Tooltip>
    );
  }

  if (!row) {
    return (
      <span className={cn(BADGE_CLASS, "text-label-secondary", className)}>
        <IconBuilding07 className="size-5 shrink-0 text-label-tertiary" aria-hidden />
        <span className="truncate">{COMPANY_BADGE_EMPTY_LABEL[empty]}</span>
      </span>
    );
  }

  const content = (
    <>
      <CompanyAvatar company={row} className="shrink-0" />
      <span className="truncate">{row.name}</span>
    </>
  );

  if (narrowOnClick) {
    return (
      <NarrowingCompanyBadge uuid={row.uuid} name={row.name} className={className}>
        {content}
      </NarrowingCompanyBadge>
    );
  }
  return <span className={cn(BADGE_CLASS, "text-label", className)}>{content}</span>;
}

/** Its own component so `useSetCompanySelection` (router + org) runs only for a clickable badge. */
function NarrowingCompanyBadge({
  uuid,
  name,
  className,
  children,
}: {
  uuid: string;
  name: string;
  className?: string;
  children: ReactNode;
}) {
  const setSelection = useSetCompanySelection();
  const onClick = (event: MouseEvent<HTMLButtonElement>) => {
    // A badge inside a clickable row narrows the page, it does not open the row.
    event.stopPropagation();
    setSelection(companySelection([uuid]));
  };
  return (
    <button
      type="button"
      onClick={onClick}
      title={`Show only ${name}`}
      className={cn(
        BADGE_CLASS,
        "cursor-pointer rounded-md text-label hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        className,
      )}
    >
      {children}
    </button>
  );
}
