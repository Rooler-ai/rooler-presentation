import type { ReactNode } from "react";

/**
 * One scrollable block in a detail panel (sidebar nav + `id` anchor for scroll-spy).
 * Ids must be unique within the view. Do not reuse values from
 * `DETAIL_VIEW_LAYOUT_SLOT_SECTION_IDS` — those are reserved for `DetailViewLayout` slot props.
 */
export interface DetailViewSection {
  id: string;
  label: string;
  content: ReactNode;
}

/**
 * Canonical props for entity detail content rendered inside `DetailPanelBody` + `DetailViewLayout`.
 * Slots are optional React nodes injected after entity `sections` (see layout merge order).
 */
export interface BaseDetailViewProps<T> {
  data: T;
  onUpdate?: (field: string, updatedData: T) => void;
  /**
   * Single edit-lock switch for the whole view — sections pass it down to
   * their field primitives (`PropertyField editable`, selectors `disabled`).
   * The value is `!useCan("<entity>:update")` OR an opener flag such as
   * `?loadView=1`; a view never decides this on its own.
   */
  readOnly?: boolean;
  loadsSlot?: ReactNode;
  filesSlot?: ReactNode;
  notesActivitySlot?: ReactNode;
  complianceSlot?: ReactNode;
  topContent?: ReactNode;
}
