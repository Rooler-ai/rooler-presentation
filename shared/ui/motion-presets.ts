import type { Transition } from "motion/react";

/**
 * How a side panel opens and closes: a firm spring that settles without
 * wobble. Shared so every right-hand panel moves the same way — the AI chat's
 * history (`widgets/deep-agent-chat`) and the messaging sidebar
 * (`widgets/chat`). Animate `width` of the panel's in-flow spacer (so the page
 * is pushed aside, not covered) and, for a fixed panel, its `x`.
 */
export const SIDE_PANEL_SPRING: Transition = { type: "spring", stiffness: 320, damping: 34 };

/** For people who ask for reduced motion: the panel snaps open/closed. */
export const INSTANT: Transition = { duration: 0 };
