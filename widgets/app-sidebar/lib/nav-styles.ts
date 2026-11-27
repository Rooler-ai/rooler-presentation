/** Shared nav row geometry (Figma `Menu`, node 90:7137). Rows are 36px on a 12px rhythm. */

export const NAV_ROW_CLASS =
  "flex h-9 w-full shrink-0 items-center justify-between gap-2 rounded-xl pl-3 pr-2 text-sm outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring";

export const NAV_ROW_LABEL_CLASS = "truncate font-medium text-foreground";

/** Figma strokes nav icons in the label colour (#2D2C2C), not the muted grey. */
export const NAV_ROW_ICON_CLASS = "size-5 shrink-0 text-foreground";

/** Chevron on a group header — points right when closed, down when open. */
export const NAV_ROW_CHEVRON_CLASS =
  "size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]/collapsible:rotate-90";

/** Icon + label cluster; the 18px gap is what aligns group labels with sub-item labels. */
export const NAV_ROW_LEAD_CLASS = "flex min-w-0 items-center gap-[18px]";

/** Sub-item link. `pr-9` reserves the lane for the pin button. Inactive links use Figma `label/secondaryLabel`. */
export const NAV_SUB_ITEM_CLASS =
  "flex h-9 w-full items-center rounded-xl pl-3 pr-9 text-sm text-label-secondary outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring";

/** The selected row — sub-item or single-destination group — reads as a card lifted off the panel. */
export const NAV_ACTIVE_CLASS =
  "bg-background font-medium text-foreground shadow-[0.5px_2px_4px_0_rgba(103,107,110,0.25)] hover:bg-background dark:shadow-[0.5px_2px_4px_0_rgba(0,0,0,0.4)] dark:ring-1 dark:ring-border";

/* --- Collapsed rail (Figma node 85:5387): a 68px column of 44px icon buttons. --- */

/** Chrome rows above the nav — logo, company, pinned — each its own 65px band. */
export const RAIL_BAND_CLASS =
  "flex h-[65px] w-full shrink-0 items-center justify-center border-b border-border px-5";

export const RAIL_BUTTON_CLASS =
  "flex size-11 shrink-0 items-center justify-center rounded-xl outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring data-[state=open]:bg-sidebar-accent";

export const RAIL_ICON_CLASS = "size-5 shrink-0 text-foreground";

/**
 * Heading of that flyout (Figma 3826:74746) — 32px, semibold, tertiary label.
 * Not a menu row: it names the group whose icon was clicked.
 */
export const RAIL_FLYOUT_TITLE_CLASS =
  "flex h-8 items-center rounded-[14px] pl-3 pr-2 text-sm/[22px] font-semibold text-label-tertiary";

/** Flyout listing a group's sub-items when the rail icon is opened. */
export const RAIL_FLYOUT_ITEM_CLASS =
  "flex h-9 w-full cursor-pointer items-center rounded-xl px-3 text-sm text-label-secondary";
