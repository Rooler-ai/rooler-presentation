/**
 * DOM `id` values for blocks that `DetailViewLayout` appends from optional slot props.
 *
 * Entity-specific rows in `sections` must use other ids (e.g. `general`, `driver-compliance`)
 * so scroll-spy and `document.getElementById` never collide with these.
 */
export const DETAIL_VIEW_LAYOUT_SLOT_SECTION_IDS = {
  compliance: "detail-slot-compliance",
  loads: "detail-slot-loads",
  files: "detail-slot-files",
  notes: "detail-slot-notes",
} as const;

export type DetailViewLayoutSlotSectionKey = keyof typeof DETAIL_VIEW_LAYOUT_SLOT_SECTION_IDS;
