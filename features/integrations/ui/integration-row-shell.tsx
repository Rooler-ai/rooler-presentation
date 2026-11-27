import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { ScopedLink } from "@/shared/ui";

import { ProviderLogo } from "./provider-logo";

/** The bordered 32px icon button of the settings cards. */
export const integrationRowIconButtonClass =
  "size-8 shrink-0 rounded-lg border border-line bg-surface p-0 text-label hover:text-primary [&_svg]:size-4";

/** The outline action button of a settings row. */
export const integrationRowButtonClass = "h-8 rounded-[10px] px-3";

/** Grey chip beside a row's name (the settings pages' chip look). */
export function IntegrationRowChip({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center rounded-[14px] bg-surface-secondary px-2 text-xs leading-[18px] font-medium text-label-tertiary",
        className,
      )}
    >
      {children}
    </span>
  );
}

interface IntegrationRowShellProps {
  logoUrl?: string | null;
  name: string;
  /** Secondary line under the name. */
  description?: ReactNode;
  /** Beside the name — a status chip. */
  badge?: ReactNode;
  /** Right side — the row's buttons. */
  control?: ReactNode;
  /** Makes the logo / name block a link (a connection row opens its detail page). */
  href?: string;
  className?: string;
  /** Portalled extras (dialogs) — render nothing in place. */
  children?: ReactNode;
}

/**
 * One integration as a settings row (`IntegrationsSettings layout="rows"`, the
 * Account settings page): the `SettingRow` look — logo, 14px name with a chip,
 * secondary description, controls on the right. A direct child of a
 * `SettingsSection` body, so the section's hairlines divide the rows.
 */
export function IntegrationRowShell({
  logoUrl,
  name,
  description,
  badge,
  control,
  href,
  className,
  children,
}: IntegrationRowShellProps) {
  const identity = (
    <>
      <ProviderLogo logoUrl={logoUrl} name={name} className="size-9 rounded-lg" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "truncate text-sm leading-5 font-medium text-label",
              href && "group-hover:text-primary",
            )}
          >
            {name}
          </span>
          {badge}
        </div>
        {description ? (
          <div className="line-clamp-2 text-xs leading-[18px] text-label-secondary">
            {description}
          </div>
        ) : null}
      </div>
    </>
  );
  const identityClass = "flex min-w-0 flex-1 items-center gap-2.5";

  return (
    <div className={cn("flex items-center justify-between gap-4 px-3 py-2.5", className)}>
      {href ? (
        <ScopedLink
          href={href}
          className={cn(
            identityClass,
            "group rounded-lg focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none",
          )}
        >
          {identity}
        </ScopedLink>
      ) : (
        <div className={identityClass}>{identity}</div>
      )}
      {control ? <div className="flex shrink-0 items-center gap-2">{control}</div> : null}
      {children}
    </div>
  );
}
