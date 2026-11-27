import type * as React from "react";

import type { FeatureKey, PlanKey } from "@/shared/feature-access";
import type { Permission } from "@/shared/rbac";

/** Иконки из lucide / remixicon / react-icons (у них разные пропсы `size`). */
export type SidebarNavIcon = React.ElementType;

/** A count on a nav row (the Safety summary badges). */
export type NavItemBadge = { count: number };

export type NavMainItem = {
  title: string;
  /** App-relative (`/dispatch/live-board`): `<ScopedLink>` добавляет организацию и выбор компаний. */
  url: string;
  icon: SidebarNavIcon;
  /** Подсветка пункта для другого префикса пути, чем `url` (например `/accounting/accounts-payable` для `…/runs`); по умолчанию префикс — сам `url`. */
  activePathPrefix?: string;
  /** Подсвечивать только при точном совпадении пути (родительский маршрут с дочерними пунктами рядом). */
  activeExact?: boolean;
  /** Показывать пункт, только если есть хотя бы одно из разрешений (any-of). */
  requiredPermissions?: Permission[];
  /**
   * Feature access (ADR 0005), all-of: скрытая фича убирает пункт, plan-locked —
   * оставляет его с замком (страница покажет upgrade-экран).
   */
  requiredFeatures?: FeatureKey[];
  /** Проставляется фильтром сайдбара (`filterByFeatures`), не реестром. */
  locked?: { requiredPlan: PlanKey | null };
  /**
   * The route is kept per company end to end (its layout wraps
   * `RequireSingleCompany`): the renderers add a "Pick one company" hint
   * while the selection is not one company. Never hides the entry — "hide"
   * is the RBAC rule for a missing permission, not for a missing selection.
   */
  singleCompany?: true;
  /** Live count chip — set by the sidebar at render time (`useSafetyNavBadges`), not the registry. */
  badge?: NavItemBadge;
};

export type NavMainGroup = {
  title: string;
  items: NavMainItem[];
  groupIcon?: SidebarNavIcon;
  /**
   * Показывать группу, только если есть хотя бы одно из разрешений (any-of).
   * Группа без своего списка живёт, пока в ней остался хоть один пункт.
   */
  requiredPermissions?: Permission[];
  /** Feature access (ADR 0005) для всей группы — как у пункта. */
  requiredFeatures?: FeatureKey[];
  /** Проставляется фильтром сайдбара (`filterByFeatures`), не реестром. */
  locked?: { requiredPlan: PlanKey | null };
  /** Рендерить как сворачиваемый раздел даже с одним подпунктом. */
  forceCollapsible?: boolean;
};

export type NavFooterItem = {
  title: string;
  /** Ссылка (внешняя — открывается в новой вкладке). */
  url?: string;
  icon: SidebarNavIcon;
  /** Вместо навигации: `report-bug` — диалог обратной связи, `support` — чат поддержки. */
  action?: "report-bug" | "support";
  /** Пункт-заглушка: страницы ещё нет, кликать не по чему. */
  disabled?: boolean;
  /** Feature access (ADR 0005), all-of: скрытая или plan-locked фича убирает пункт. */
  requiredFeatures?: FeatureKey[];
  /** As on `NavMainItem` — the route sits behind `RequireSingleCompany`. No footer entry does today. */
  singleCompany?: true;
};

export type NavFooterGroup = {
  title: string;
  /** Иконка в заголовке коллапса; иначе берётся иконка первого пункта. */
  groupIcon?: SidebarNavIcon;
  items: NavFooterItem[];
};
