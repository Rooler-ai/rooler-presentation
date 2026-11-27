import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

export type SettingsSectionProps = {
  title: ReactNode;
  description?: ReactNode;
  /** Right of the title — e.g. an outline "Add contact" button. */
  action?: ReactNode;
  /**
   * Full width under the title, still on the grey header (Figma 5764:93038 — the
   * "Always checked on every report" callout). Use `SettingsSectionNotice` or any node.
   */
  notice?: ReactNode;
  /** Anchor id (scroll target, `aria-labelledby`). */
  id?: string;
  className?: string;
  /** Extra classes for the white body card. */
  bodyClassName?: string;
  /** Rows (`SettingRow`) — divided by hairlines; anything else renders as-is. */
  children?: ReactNode;
};

/**
 * One block of a settings page (Hiring pipeline, Figma 5764:91726 "Hiring requirements",
 * "MVR", "PSP report"…): a grey `surface-secondary` frame with the title and
 * description, holding a white body card whose direct children are divided by
 * `line` hairlines. A section with no children renders the header alone.
 */
export const SettingsSection = ({
  title,
  description,
  action,
  notice,
  id,
  className,
  bodyClassName,
  children,
}: SettingsSectionProps) => {
  const titleId = id ? `${id}-title` : undefined;
  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className={cn("flex flex-col rounded-2xl border border-line bg-surface-secondary", className)}
    >
      <header className="flex flex-col gap-2.5 px-3 py-2.5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 id={titleId} className="text-base leading-6 font-medium text-label">
              {title}
            </h2>
            {description ? (
              <p className="text-sm leading-5 text-label-secondary">{description}</p>
            ) : null}
          </div>
          {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
        </div>
        {notice}
      </header>
      {children ? (
        <div
          className={cn(
            "-mx-px -mb-px flex flex-col divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface",
            bodyClassName,
          )}
        >
          {children}
        </div>
      ) : null}
    </section>
  );
};

/**
 * The white callout of a section header (Figma 5764:92300): an icon and a line of
 * secondary text in a bordered card — pass it as `SettingsSection notice=`.
 */
export const SettingsSectionNotice = ({
  icon,
  children,
}: {
  icon?: ReactNode;
  children: ReactNode;
}) => (
  <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm leading-6 font-medium text-label-secondary [&>svg]:size-5 [&>svg]:shrink-0">
    {icon}
    <p className="min-w-0">{children}</p>
  </div>
);
