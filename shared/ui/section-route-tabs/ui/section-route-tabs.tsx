"use client";

import { usePathname } from "next/navigation";
import type * as React from "react";

import { cn } from "@/shared/lib/cn";
import { appRelativePathname, useOrgOptional } from "@/shared/tenancy";

import { ScopedLink } from "../../scoped-link";

export type SectionRouteTab = {
  /** App-relative (`/loads`), scoped by the link; an already scoped href is rendered as given. */
  href: string;
  label: string;
  /** Lucide / Remix / react-icons — как в сайдбаре. Необязательна. */
  icon?: React.ElementType;
  /**
   * Сколько строк под этой вкладкой — чип справа от подписи. `undefined`
   * (счёт ещё не пришёл) чипа не рисует: пустой кружок читается как ноль.
   */
  count?: number;
  /**
   * Colours the count chip by role instead of the tab's own colour — the
   * Safety badges (red blocking, violet needs-attention, blue disputes, amber to coach).
   */
  countTone?: SectionRouteTabCountTone;
};

export type SectionRouteTabCountTone = "red" | "violet" | "blue" | "amber";

const COUNT_TONE_CLASSES: Record<SectionRouteTabCountTone, string> = {
  red: "bg-accent-red/10 text-accent-red",
  violet: "bg-accent-violet/10 text-accent-violet",
  blue: "bg-accent-blue/10 text-accent-blue",
  amber: "bg-accent-orange/10 text-accent-orange",
};

/**
 * `pill` — основной уровень навигации (залитая пилюля активна).
 * `underline` — вторичный уровень: подчёркнутые табы на базовой линии.
 * `segmented` — вторичный уровень: единая бордюр-группа на muted-фоне с
 * залитым «приподнятым» активным сегментом; визуально подчинён pill-родителю.
 * `card` — навигация по разделам страницы-детали: каждый таб — отдельная
 * карточка 36px с бордюром и мягкой тенью, активный залит primary.
 */
export type SectionRouteTabsVariant = "pill" | "underline" | "segmented" | "card";

type SectionRouteTabsProps = {
  tabs: SectionRouteTab[];
  "aria-label": string;
  className?: string;
  variant?: SectionRouteTabsVariant;
  /**
   * Точный href активной вкладки. Передаётся, когда активность задаётся не
   * маршрутом, а query-параметром (вкладки на одной странице). Если не задан —
   * активность определяется по текущему pathname.
   */
  activeHref?: string;
};

const isPathActive = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

const focusRing =
  "ring-offset-background focus-visible:ring-ring outline-none focus-visible:ring-2 focus-visible:ring-offset-2";

const VARIANT_STYLES: Record<
  SectionRouteTabsVariant,
  {
    nav: string;
    tab: string;
    active: string;
    inactive: string;
    iconSize: string;
  }
> = {
  pill: {
    nav: "flex w-max gap-1",
    tab: cn(
      "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
      focusRing,
    ),
    active: "bg-primary text-primary-foreground shadow-none",
    inactive: "text-muted-foreground hover:bg-muted/80 hover:text-foreground",
    iconSize: "size-4",
  },
  // Design-refresh spec (Figma qACvR0s9rEd08qvY9jio0m): 14px labels on a `border-line`
  // baseline, active marked by a 2px `label-secondary` underline under the label only.
  underline: {
    nav: "flex w-full items-end gap-1 border-b border-line",
    tab: cn(
      "relative inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-2 py-2 text-sm font-medium transition-colors",
      "after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:bg-label-secondary after:transition-opacity",
      focusRing,
    ),
    active: "text-label after:opacity-100",
    inactive: "text-label-secondary hover:text-label after:opacity-0",
    iconSize: "size-3.5",
  },
  // Design-refresh spec (Figma 1389:104443, driver detail page): 36px cards with
  // a 12px radius; inactive sits on `bg-surface` with a hairline border and a
  // soft ambient shadow, active is filled with `primary`.
  card: {
    /* Full width, not `w-max`: every caller paints this strip (`bg-surface p-3`)
       as the band between the detail header and the body, and a max-content nav
       left the band ending mid-row with the page background showing through the
       rest of it. The tabs keep their own size — nothing here stretches them. */
    nav: "flex w-full flex-wrap items-center gap-2",
    tab: cn(
      "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-sm font-medium transition-colors",
      focusRing,
    ),
    active: "bg-primary text-primary-foreground",
    inactive: cn(
      "border border-line bg-surface text-label",
      "shadow-[0_0_4px_0_rgba(181,181,181,0.25)] hover:bg-surface-secondary",
    ),
    iconSize: "size-4",
  },
  segmented: {
    nav: "inline-flex w-max items-center gap-1 rounded-lg border border-border bg-muted/60 p-1",
    tab: cn(
      "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-all",
      focusRing,
    ),
    active: "bg-background text-foreground shadow-sm",
    inactive: "text-muted-foreground hover:text-foreground",
    iconSize: "size-3.5",
  },
};

export const SectionRouteTabs = ({
  tabs,
  "aria-label": ariaLabel,
  className,
  variant = "pill",
  activeHref,
}: SectionRouteTabsProps) => {
  const pathname = usePathname();
  const org = useOrgOptional();
  const styles = VARIANT_STYLES[variant];
  // An app-relative tab is matched against the pathname without its org
  // segment; an already scoped one against the pathname as is.
  const isTabActive = (href: string) =>
    isPathActive(pathname, href) ||
    (org !== null && isPathActive(appRelativePathname(pathname), href));

  return (
    <nav aria-label={ariaLabel} className={cn(styles.nav, className)}>
      {tabs.map((tab) => {
        const isActive = activeHref !== undefined ? tab.href === activeHref : isTabActive(tab.href);
        const Icon = tab.icon;

        return (
          <ScopedLink
            key={tab.href}
            href={tab.href}
            prefetch
            scroll={false}
            aria-current={isActive ? "page" : undefined}
            className={cn(styles.tab, isActive ? styles.active : styles.inactive)}
          >
            {Icon ? (
              <Icon
                className={cn(
                  styles.iconSize,
                  "shrink-0",
                  // The detail-page cards draw an inactive icon at full label colour;
                  // the other variants dim it (Figma 5377:96150 vs the pill strip).
                  variant !== "card" && !isActive && "opacity-70",
                )}
                aria-hidden
              />
            ) : null}
            <span>{tab.label}</span>
            {/* `bg-current/10` — чип берёт цвет самой вкладки, поэтому одинаково
                читается и на подчёркнутой, и на залитой primary активной. */}
            {tab.count !== undefined ? (
              <span
                className={cn(
                  "ml-0.5 inline-flex min-w-4 items-center justify-center rounded-full px-1 text-[11px]/4 font-semibold tabular-nums",
                  tab.countTone ? COUNT_TONE_CLASSES[tab.countTone] : "bg-current/10",
                )}
              >
                {tab.count}
              </span>
            ) : null}
          </ScopedLink>
        );
      })}
    </nav>
  );
};
