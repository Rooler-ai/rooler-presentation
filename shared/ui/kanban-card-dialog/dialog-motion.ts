/**
 * How a board card's dialogs come and go: they open with a small zoom — from
 * 90% — and a fade, over 300ms, and close at once, with no animation. The stock
 * dialog zooms from 95% in 200ms, which is too little and too quick to read as
 * motion; every closing animation tried here read as a glitch rather than as
 * motion.
 *
 * Passed as `FormModal contentClassName` (`KanbanCardDialog` does). The `!`
 * makes these win over the stock dialog's own animations whatever the
 * stylesheet's order. Off under `prefers-reduced-motion`.
 */
export const KANBAN_CARD_DIALOG_MOTION =
  "duration-300 ease-out data-[state=open]:zoom-in-90! data-[state=closed]:animate-none! motion-reduce:animate-none";

/**
 * The backdrop leaves with its dialog — at once. Left to its stock fade it would
 * linger for a moment over a page whose dialog is already gone. Passed as
 * `FormModal overlayClassName`.
 */
export const KANBAN_CARD_DIALOG_OVERLAY_MOTION =
  "data-[state=closed]:animate-none! motion-reduce:animate-none";
