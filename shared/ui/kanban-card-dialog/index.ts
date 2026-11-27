/**
 * A board card's dialog — the company task board's 880px record view (title
 * block, properties rail, Comments / Activity card, "…" + Cancel footer) as
 * slots, so every board opens its cards the same way.
 */
export { KANBAN_CARD_DIALOG_MOTION, KANBAN_CARD_DIALOG_OVERLAY_MOTION } from "./dialog-motion";
export {
  KanbanCardDialog,
  KanbanCardDialogField,
  KanbanCardDialogLayout,
  KanbanCardDialogProperty,
  KanbanCardDialogRailSection,
  KanbanCardDialogSection,
  KanbanCardDialogSpinner,
  KanbanCardDialogTextBlock,
  kanbanCardDialogEditableValueClass,
  kanbanCardDialogRailFieldClass,
  type KanbanCardDialogLayoutProps,
  type KanbanCardDialogProps,
} from "./kanban-card-dialog";
export {
  KanbanCardDialogCommentBox,
  KanbanCardDialogTimeline,
  splitKanbanCardTimeline,
  type KanbanCardDialogCommentBoxProps,
  type KanbanCardDialogEntry,
  type KanbanCardDialogTimelineProps,
} from "./kanban-card-dialog-timeline";
