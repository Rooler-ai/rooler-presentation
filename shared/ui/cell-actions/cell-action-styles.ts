/**
 * Shared button base used by `<CellActions>` and `<CellCopyButton>` so a copy
 * affordance always looks identical regardless of where it lives in a table.
 */
export const cellActionButtonBase =
  "h-6 shrink-0 cursor-pointer rounded-sm border bg-background shadow-sm hover:bg-accent hover:text-accent-foreground";

/**
 * Wrapper classes for an absolute, hover-revealed cluster anchored to the
 * right edge of the host cell. The host element MUST be `relative` and
 * declare the named group `group/cell` (see `<CellActions>` JSDoc).
 */
export const cellActionsOverlayBase =
  "absolute inset-y-0 right-0 z-10 flex items-center gap-1 pr-1 opacity-0 transition-opacity duration-75 group-hover/cell:opacity-100";
