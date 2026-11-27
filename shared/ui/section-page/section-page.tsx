import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

export type SectionPageProps = {
  children: ReactNode;
  className?: string;
};

/**
 * The edge-to-edge shell of a section list page (Fleet › Trucks, every Safety
 * list): cancels the tenant shell's padding so the 54px header and any tab
 * strip run full width; the page reapplies `px-4` around its own content.
 * `relative` gives in-page overlays (detail panels, map controls) their box.
 */
export const SectionPage = ({ children, className }: SectionPageProps) => (
  <div
    className={cn(
      "relative -mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6",
      className,
    )}
  >
    {children}
  </div>
);

export type SectionPageHeaderProps = {
  title: ReactNode;
  /** Secondary line under the title (grows the header past 54px). */
  description?: ReactNode;
  /** Right side — the page's buttons and links; wraps under the title on narrow screens. */
  actions?: ReactNode;
  /**
   * The page's tab row (`PageHeaderTabs`), in the header's white block under
   * the title row: the header then draws no rule and its title row is 60px
   * (the page header standard, docs/guides/detail-view-standard.md; Figma
   * 6072:93415). `bordered` is ignored with it.
   */
  tabs?: ReactNode;
  /**
   * The hairline under the header. Off when an underline tab strip follows
   * (Fleet › Insurance) — the strip draws its own rule; a new page puts its
   * tabs in `tabs` instead.
   */
  bordered?: boolean;
  className?: string;
};

/**
 * The 54px title header of a section list page (Figma Trucks): a 20px medium
 * title on the surface background, actions on the right. Used inside
 * `SectionPage`. 54px with its rule, as `DetailPageHeader` and the sidebar's
 * organization row, so the rule lines up with the sidebar's; the body's first
 * panel follows after 4px of the secondary background (Figma 6255:101558).
 * With `tabs`, a 60px title row over the tab row and no rule.
 */
export const SectionPageHeader = ({
  title,
  description,
  actions,
  tabs,
  bordered = true,
  className,
}: SectionPageHeaderProps) => {
  const row = (
    <>
      {description ? (
        <div className="flex min-w-0 flex-col">
          <h1 className="text-xl leading-8 font-medium text-label">{title}</h1>
          <p className="text-sm leading-5 text-label-secondary">{description}</p>
        </div>
      ) : (
        <h1 className="text-xl leading-8 font-medium text-label">{title}</h1>
      )}
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </>
  );

  if (tabs) {
    return (
      <header className={cn("flex shrink-0 flex-col bg-surface", className)}>
        <div className="flex min-h-[60px] shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
          {row}
        </div>
        {tabs}
      </header>
    );
  }

  // 55px = the 54px row plus its 1px rule, the box the hand-rolled section
  // headers draw: the rule then meets the sidebar's company row (its band is
  // 55px for exactly this), instead of sitting 1px above it.
  return (
    <header
      className={cn(
        "flex min-h-[55px] shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-surface px-4 py-2",
        bordered && "border-b border-line",
        className,
      )}
    >
      {row}
    </header>
  );
};
