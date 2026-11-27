import { cn } from "@/shared/lib/cn";

import type { NavItemBadge } from "../model/nav-types";

/**
 * The count on a nav row (Figma 5825:110767): a 20px grey circle with the
 * number in 10px semibold — one quiet look for every section, no status
 * colour; it widens into a pill for "99+".
 */
export const NavItemCountBadge = ({
  badge,
  className,
}: {
  badge: NavItemBadge | undefined;
  className?: string;
}) => {
  if (!badge || badge.count <= 0) return null;

  return (
    <span
      className={cn(
        "ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-line px-1 text-[10px]/3.5 font-semibold text-label tabular-nums",
        className,
      )}
    >
      {badge.count > 99 ? "99+" : badge.count}
    </span>
  );
};
