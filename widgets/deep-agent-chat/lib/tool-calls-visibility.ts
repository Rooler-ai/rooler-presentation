/**
 * Whether everyone sees the agent's tool calls as cards (Figma 4769:96468) — live while
 * a reply runs and afterwards in the saved thread, with a paused call's approval as the
 * detailed card (its parameters + Reject / Accept) — or only debug mode does, and users
 * get a short changing status line (`tool-status-phrase.ts`) and the simple approval
 * sentence (`approval-phrase.ts`, Figma 4770:96904) instead.
 *
 * On (2026-09-29): the design shows the cards to everyone, and the backend sends no
 * readable status or approval text for the other look — it would be the front end's
 * guesswork. Flip to `false` to go back; debug mode shows the cards either way.
 */
export const SHOW_TOOL_CALLS_TO_EVERYONE = true;
