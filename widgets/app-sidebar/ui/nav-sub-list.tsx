"use client";

import { cn } from "@/shared/lib/cn";
import { useSingleCompanyId } from "@/shared/tenancy";
import { ScopedLink } from "@/shared/ui";
import { IconLock01 } from "@/shared/ui/icons";

import type { NavItemBadge } from "../model/nav-types";
import { NAV_ACTIVE_CLASS, NAV_SUB_ITEM_CLASS } from "../lib/nav-styles";
import { NavElbow } from "./nav-elbow";
import { NavItemCountBadge } from "./nav-item-count-badge";
import { Pin02Icon } from "./pin-02-icon";

/** Half a 36px row — where the elbow meets the row's vertical centre. */
const ELBOW_DROP = "28px";

export type NavSubItemView = {
  /** The app-relative route the pin / Menu-settings entry is stored under — the item's `url`. */
  key: string;
  title: string;
  url: string;
  isActive: boolean;
  /** Plan-locked (ADR 0005): the row stays, badged; its page shows the upgrade screen. */
  locked?: boolean;
  /** The route is behind `RequireSingleCompany`: hinted while the selection is not one company. */
  singleCompany?: boolean;
  /** Live count chip at the row's end (the Safety summary badges). */
  badge?: NavItemBadge;
};

/**
 * The trailing badge of a nav row. The plan lock wins — that page shows the
 * upgrade screen before it would ask for a company. The company hint is the
 * same glyph with its own title: it says "this page needs one company", and
 * the entry stays clickable (the page's own card picks one).
 */
export const NavRowBadge = ({
  locked,
  companyHint,
  badge,
  badgeClassName,
}: {
  locked?: boolean;
  companyHint?: boolean;
  /** Live count chip (the Safety summary badges) — drawn when nothing locks or hints. */
  badge?: NavItemBadge;
  /** Passed to the count chip (the pin-lane placement). */
  badgeClassName?: string;
}) => {
  const label = locked ? "Not in your plan" : companyHint ? "Pick one company" : null;
  if (!label) return <NavItemCountBadge badge={badge} className={badgeClassName} />;
  return (
    <span role="img" aria-label={label} title={label} className="ml-auto flex shrink-0">
      <IconLock01 className="size-4 text-label-tertiary" />
    </span>
  );
};

/**
 * Whether a `singleCompany` entry needs the hint right now: the selection is
 * not one company (and not the only company of a one-company org).
 */
export const useCompanyHint = (): ((item: Pick<NavSubItemView, "singleCompany">) => boolean) => {
  const singleCompanyId = useSingleCompanyId();
  return (item) => Boolean(item.singleCompany) && singleCompanyId === null;
};

type NavSubListProps = {
  items: NavSubItemView[];
  isPinned: (key: string) => boolean;
  onTogglePin: (key: string) => void;
  /** Records which copy of the route was opened so only it keeps the active highlight. */
  onNavigate?: (url: string) => void;
  /** Pinned rows expose an always-visible unpin control; nested rows reveal it on hover. */
  variant?: "nested" | "pinned";
};

export const NavSubList = ({
  items,
  isPinned,
  onTogglePin,
  onNavigate,
  variant = "nested",
}: NavSubListProps) => {
  const needsCompanyHint = useCompanyHint();

  if (!items.length) return null;

  return (
    <ul className="relative ml-[22px] flex flex-col">
      {/* Spine: runs from the group header down to the last elbow, and no further. */}
      <span
        aria-hidden
        className="pointer-events-none absolute left-0 top-0 w-px bg-border"
        style={{ height: `calc(100% - ${ELBOW_DROP})` }}
      />

      {items.map((item) => {
        const pinned = isPinned(item.key);
        // A pin always on screen keeps its own lane, the count beside it. Otherwise
        // the count sits in the pin's lane and gives way to it on hover (or when the
        // pin has keyboard focus).
        const pinAlwaysShown = variant === "pinned" || pinned;
        const countInPinLane = !pinAlwaysShown && !item.locked && (item.badge?.count ?? 0) > 0;

        return (
          <li key={item.url} className="group/sub-item relative pl-4">
            <NavElbow />

            <ScopedLink
              href={item.url}
              onClick={() => onNavigate?.(item.url)}
              className={cn(
                NAV_SUB_ITEM_CLASS,
                countInPinLane && "pr-2",
                item.isActive && NAV_ACTIVE_CLASS,
              )}
            >
              <span className="truncate">{item.title}</span>
              <NavRowBadge
                locked={item.locked}
                companyHint={needsCompanyHint(item)}
                badge={item.badge}
                badgeClassName={
                  countInPinLane
                    ? // Centred on the 24px pin button's spot (`right-2`).
                      "mr-0.5 transition-opacity group-hover/sub-item:opacity-0 group-has-[button:focus-visible]/sub-item:opacity-0"
                    : undefined
                }
              />
            </ScopedLink>

            <button
              type="button"
              onClick={() => onTogglePin(item.key)}
              aria-label={`${pinned ? "Unpin" : "Pin"} ${item.title}`}
              title={pinned ? "Unpin" : "Pin"}
              className={cn(
                "absolute right-2 top-1/2 z-10 flex size-6 -translate-y-1/2 items-center justify-center rounded-md outline-none transition-opacity hover:bg-sidebar-accent focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                // Pinned rows keep the control on screen; the rest only offer it on hover.
                pinAlwaysShown ? "opacity-100" : "opacity-0 group-hover/sub-item:opacity-100",
              )}
            >
              <Pin02Icon
                className={cn("size-4", pinned ? "text-primary" : "text-muted-foreground")}
              />
            </button>
          </li>
        );
      })}
    </ul>
  );
};
