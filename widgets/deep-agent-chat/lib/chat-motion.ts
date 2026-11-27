import type { Transition } from "motion/react";

/**
 * The chat's one spring for anything that changes size or place around the composer:
 * the bar travelling between the new-thread screen and the thread, the input growing
 * with its text, the approval bar unfolding over it. Firm, no wobble on arrival.
 */
export const LAYOUT_SPRING: Transition = { type: "spring", stiffness: 380, damping: 38, mass: 0.9 };
