import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { ScopedLink } from "@/shared/ui";

import { ProviderLogo } from "./provider-logo";

interface IntegrationCardShellProps {
  logoUrl?: string | null;
  name: string;
  /** Second line under the name (provider description / job blurb). */
  description?: ReactNode;
  /** Bottom-left status text ("Connected", "Connect", …). */
  status: ReactNode;
  /** Bottom-right 30px circle content (16px icon). */
  indicator: ReactNode;
  /** Extra bottom-right controls next to the indicator (e.g. a menu trigger). */
  trailing?: ReactNode;
  className?: string;
  /** Makes the logo/name block a link (a connection card opens its detail page). */
  href?: string;
  children?: ReactNode;
}

/**
 * Figma integration card (3011:79181): white logo/name block on top, card-grey
 * status row below. Shared by connection and provider cards so both tabs read
 * as one grid.
 */
export function IntegrationCardShell({
  logoUrl,
  name,
  description,
  status,
  indicator,
  trailing,
  className,
  href,
  children,
}: IntegrationCardShellProps) {
  const topClassName = "flex items-center gap-2.5 bg-surface p-3";
  const top = (
    <>
      <ProviderLogo
        logoUrl={logoUrl}
        name={name}
        className="h-16 w-[70px] rounded-lg"
        imgClassName="size-10"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="truncate text-base leading-[22px] font-medium text-label">{name}</div>
        {description ? (
          <div className="line-clamp-2 text-sm leading-5 font-medium text-label-tertiary">
            {description}
          </div>
        ) : null}
      </div>
    </>
  );

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-xl border border-line bg-surface-card",
        className,
      )}
    >
      {href ? (
        <ScopedLink
          href={href}
          className={cn(
            topClassName,
            "transition-colors hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30",
          )}
        >
          {top}
        </ScopedLink>
      ) : (
        <div className={topClassName}>{top}</div>
      )}
      <div className="flex items-center justify-between gap-2 p-3">
        <div className="min-w-0 text-sm leading-[22px] font-medium text-label">{status}</div>
        <div className="flex shrink-0 items-center gap-1">
          {trailing}
          <span className="flex size-[30px] items-center justify-center rounded-full border border-line bg-surface">
            {indicator}
          </span>
        </div>
      </div>
      {children}
    </div>
  );
}
