import type { ComponentType, SVGProps } from "react";

/** One page in a settings rail. */
export type SettingsNavItem<Slug extends string = string> = {
  slug: Slug;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /**
   * The page can't render as things stand (e.g. it needs one company): the rail
   * marks it with a lock carrying this text. The entry stays clickable.
   */
  lockedHint?: string;
};

/** A titled group of rail pages. */
export type SettingsNavSection<Item extends SettingsNavItem = SettingsNavItem> = {
  title: string;
  items: Item[];
};

/**
 * The rail narrowed to a typed query: a page stays when its name carries the
 * query, and a section named by it stays whole. An empty query narrows nothing.
 */
export const filterSettingsNav = <Section extends SettingsNavSection>(
  sections: readonly Section[],
  query: string,
): Section[] => {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...sections];
  return sections
    .map((section) =>
      section.title.toLowerCase().includes(needle)
        ? section
        : {
            ...section,
            items: section.items.filter((item) => item.label.toLowerCase().includes(needle)),
          },
    )
    .filter((section) => section.items.length > 0);
};
