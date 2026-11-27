import type { MenuSettings } from "../model/use-menu-settings";
import type { NavMainGroup } from "../model/nav-types";

/**
 * Applies the user's Menu settings to the RBAC-filtered nav: reorders groups
 * and drops hidden groups/items. Pure — safe to memo on (groups, settings).
 *
 * Settings referencing groups/items that no longer exist are ignored; groups
 * missing from `groupOrder` (added after the user last saved) keep their
 * default relative order after the ordered ones. A group whose every item is
 * hidden disappears with them. Items are keyed by their app-relative `url`
 * (`/fleet/trucks`), the identity the settings are stored under.
 *
 * A single-destination group is managed by its header eye alone — the same
 * rule the Menu settings drawer applies when it builds its draft. Honour it
 * here too, or a stale per-item hide from an earlier multi-item state strands
 * the group invisible with no row in the drawer to turn it back on.
 */
export const applyMenuSettings = (
  groups: NavMainGroup[],
  settings: MenuSettings,
): NavMainGroup[] => {
  const hiddenGroups = new Set(settings.hiddenGroups);
  const hiddenItems = new Set(settings.hiddenItems);

  const orderIndex = new Map(settings.groupOrder.map((title, index) => [title, index]));
  const ordered =
    orderIndex.size === 0
      ? groups
      : groups
          .map((group, defaultIndex) => ({ group, defaultIndex }))
          .sort((a, b) => {
            const ai = orderIndex.get(a.group.title) ?? Number.MAX_SAFE_INTEGER;
            const bi = orderIndex.get(b.group.title) ?? Number.MAX_SAFE_INTEGER;
            return ai !== bi ? ai - bi : a.defaultIndex - b.defaultIndex;
          })
          .map(({ group }) => group);

  return ordered
    .filter((group) => !hiddenGroups.has(group.title))
    .map((group) => ({
      ...group,
      items:
        group.items.length <= 1
          ? group.items
          : group.items.filter((item) => !hiddenItems.has(item.url)),
    }))
    .filter((group) => group.items.length > 0);
};
