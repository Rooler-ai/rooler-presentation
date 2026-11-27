/**
 * Icon-button styling for the `bar` toolbar variant (`DataGridTable
 * toolbarVariant="bar"`): the built-in Columns and Export buttons are
 * `size-9 rounded-[10px]`, and anything a table adds beside them via
 * `renderToolbarEnd` (QueryFilterButton, ImportButton, custom actions) must
 * match — pass this as its `className`. Every list table in the app uses the
 * `bar` variant; don't hand-roll the string per feature.
 */
export const toolbarIconButtonClass = "size-9 shrink-0 rounded-[10px] border-line shadow-none";

/**
 * A dropdown filter in a `bar` toolbar (Figma 5820:100567 — Safety › Claims'
 * Type and Status, the drivers board's Show and Sort): 36px, at least 130px,
 * a medium label, the 20px chevron at the right edge. Pass it to the
 * `SelectTrigger` with `icon={IconChevronDown}`.
 */
export const toolbarDropdownTriggerClass =
  "h-9 w-auto min-w-[130px] rounded-[10px] border-line bg-surface font-medium shadow-none";

/** The same look for the query-config quick filters (`QueryQuickFilters itemClassName`). */
export const toolbarQuickFilterItemClass =
  "min-w-[130px] font-medium [&>svg]:ml-auto [&>svg]:size-5";
