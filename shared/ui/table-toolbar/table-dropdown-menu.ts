/** Shared dropdown menu styles (column header menu, bulk actions, …). */
export const tableDropdownMenuContentClassName = "w-52 rounded-xl";

export const tableDropdownMenuContentProps = {
  align: "start" as const,
  sideOffset: 10,
};

export const tableDropdownMenuItemIconClassName = "size-4 text-muted-foreground shrink-0";

/** Bulk selection trigger — single toolbar control. */
export const tableSelectionTriggerClassName =
  "flex h-8 shrink-0 items-center overflow-hidden rounded-md border border-primary/20 bg-primary/10 text-primary";

export const tableSelectionTriggerSegmentClassName =
  "h-8 shrink-0 rounded-none border-0 bg-transparent text-primary shadow-none hover:bg-primary/15 hover:text-primary focus-visible:ring-0";
