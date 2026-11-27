import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

export type CompanySettingsSectionProps = {
  /** Right-aligned header actions (outline `h-9 rounded-[10px]` buttons). */
  actions?: ReactNode;
  /** Optional row inside the header, e.g. `<PillTabs>` (Figma 3002:78722). */
  tabs?: ReactNode;
  /** Body padding is `p-4` by default; override (e.g. `p-0`) for full-bleed tables. */
  bodyClassName?: string;
  className?: string;
  children: ReactNode;
};

/**
 * Administration section frame: an optional header row (actions and/or tabs)
 * over a padded body. The section carries no title of its own — the shell's
 * nav already names the page, and repeating it cost a full row on every
 * screen. The shell's content pane has no padding, so every company-settings
 * page wraps its content in this component — except the role pages under
 * Users, which paint their own edge-to-edge header / strip / footer frame.
 */
export const CompanySettingsSection = ({
  actions,
  tabs,
  bodyClassName,
  className,
  children,
}: CompanySettingsSectionProps) => (
  <div className={cn("flex min-h-0 flex-1 flex-col", className)}>
    {actions || tabs ? (
      <header
        className={cn(
          "flex shrink-0 flex-col border-b border-line bg-surface px-4 py-[11px]",
          actions && tabs && "gap-[10px]",
        )}
      >
        {actions ? <div className="flex items-center justify-end gap-2">{actions}</div> : null}
        {tabs}
      </header>
    ) : null}
    <div className={cn("flex min-h-0 flex-1 flex-col p-4", bodyClassName)}>{children}</div>
  </div>
);
