/**
 * Whether a nav item owns the current page. Both sides are app-relative (the
 * org segment already stripped from `pathname`): the item is active on its
 * `url` and everything under it, or under `activePathPrefix` when that is set,
 * or on the exact path only with `activeExact`.
 */
export const isNavItemActive = (
  pathname: string,
  url: string,
  activePathPrefix?: string,
  activeExact?: boolean,
): boolean => {
  if (activeExact) return pathname === (activePathPrefix ?? url);
  if (activePathPrefix) {
    return pathname === activePathPrefix || pathname.startsWith(`${activePathPrefix}/`);
  }
  if (url === "/") return pathname === "/";
  return pathname === url || pathname.startsWith(`${url}/`);
};
