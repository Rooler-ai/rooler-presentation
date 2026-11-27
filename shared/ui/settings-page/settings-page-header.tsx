import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

export type SettingsPageHeaderProps = {
  title: ReactNode;
  description?: ReactNode;
  /** Right side — a `SegmentedControl`, an "Add" button, a status chip. */
  actions?: ReactNode;
  className?: string;
};

/**
 * The title block of an Administration settings page (Hiring pipeline, Figma
 * 5764:91726): an 18px medium title over a secondary description, actions on the
 * right (wrapping under on narrow panes). Use inside a
 * `flex min-h-full flex-col gap-3 px-4 pt-4` page column.
 */
export const SettingsPageHeader = ({
  title,
  description,
  actions,
  className,
}: SettingsPageHeaderProps) => (
  <header className={cn("flex flex-wrap items-start justify-between gap-3", className)}>
    <div className="flex min-w-0 flex-col gap-0.5">
      <h2 className="text-lg leading-7 font-medium text-label">{title}</h2>
      {description ? <p className="text-sm leading-5 text-label-secondary">{description}</p> : null}
    </div>
    {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
  </header>
);
