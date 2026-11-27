/**
 * The panels that live at the right-hand edge — messaging (Telegram / email / app
 * chat), the AI chat and the support chat — never show together: opening one
 * closes the others. Pure rule, given the open states before and after a change.
 */
export interface RightPanelsState {
  chat: boolean;
  ai: boolean;
  support: boolean;
}

export type RightPanel = keyof RightPanelsState;

const PANELS: readonly RightPanel[] = ["chat", "ai", "support"];

/**
 * Which panels to close after `next` replaced `prev`: every panel that was already
 * open when another one opened. Empty when nothing just opened over something.
 */
export function panelsToClose(prev: RightPanelsState, next: RightPanelsState): RightPanel[] {
  const opened = PANELS.filter((panel) => !prev[panel] && next[panel]);
  if (opened.length === 0) return [];
  return PANELS.filter((panel) => next[panel] && !opened.includes(panel));
}
