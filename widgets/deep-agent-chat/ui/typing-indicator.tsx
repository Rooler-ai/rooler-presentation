"use client";

/**
 * The reply-in-progress line: a dotted "thinking orb" in its `solving` state
 * (vendored from thinking-orbs, `@/shared/ui/components/thinking-orb`) beside a
 * phrase animated the way the library's demo does it (`ThinkingText`)
 * — "Thinking…" until the agent reports what it is doing ("Checking available
 * drivers…"), then each status slides up into the next as the work moves on.
 * For people who ask for reduced motion the orb stands still and the phrase
 * simply swaps.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ThinkingOrb, ThinkingText, useTokenColor } from "@/shared/ui/components/thinking-orb";
import { THINKING_PHRASE } from "../lib/tool-status-phrase";
import { useSteadyValue } from "../lib/use-steady-value";

/** Multiplier on the preset's dot radius — more visible without growing the orb. */
const ORB_DOT_SIZE = 1.6;
/** How much darker than `--primary` the orb is drawn in the light theme (0–1). */
const ORB_LIGHT_DARKEN = 0.25;

/** How long a status phrase stays up at least before the next one replaces it. */
const STATUS_MIN_MS = 1500;

export function TypingIndicator({
  status,
  appear = false,
}: {
  status?: string;
  /** Fade in a beat after the message it answers has arrived. */
  appear?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  // Each phrase stays readable: a tool done in 200ms would flash and snap back to
  // "Thinking…" (the parameter keeps its name; `status` below is the held one).
  status = useSteadyValue(status, STATUS_MIN_MS);
  // Before the agent names its first step the line still says something.
  const label = status ?? THINKING_PHRASE;
  // The orb in our brand colour (`--primary`), resolved per theme — a shade
  // darker on the light page, where the orb's depth ramp washes it out.
  const brand = useTokenColor("--primary", { lightDarken: ORB_LIGHT_DARKEN });
  const entrance =
    appear && !reduceMotion
      ? {
          initial: { opacity: 0 },
          animate: { opacity: 1 },
          transition: { duration: 0.2, delay: 0.18 },
        }
      : {};

  return (
    <motion.div
      {...entrance}
      className="flex h-[38px] items-center gap-2"
      role="status"
      aria-live="polite"
    >
      {/* The 20px inline-text preset with the dots drawn a bit larger (`dotSize`) — at
          the stock radius they read too faint beside the text. It follows the light /
          dark theme and freezes on one frame for people who ask for reduced motion. */}
      <ThinkingOrb
        state="solving"
        size={20}
        dotSize={ORB_DOT_SIZE}
        color={brand}
        aria-hidden
        className="shrink-0"
      />
      <span className="sr-only">{label}</span>
      {/* One line tall, clipped top and bottom only: the old phrase leaves upward as the new one rises.
          The current phrase sits in flow and gives the line its width; `popLayout` lifts
          the leaving one out of flow for its exit. */}
      <span className="relative flex h-5 min-w-0 overflow-y-clip" aria-hidden>
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={label}
            className="block min-w-0 truncate"
            initial={reduceMotion ? false : { y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={
              reduceMotion ? { opacity: 0, transition: { duration: 0 } } : { y: -12, opacity: 0 }
            }
            transition={{ duration: 0.25, ease: "easeOut" }}
          >
            {reduceMotion ? (
              <span className="text-sm/5 text-label-tertiary">{label}</span>
            ) : (
              <ThinkingText className="text-sm/5">{label}</ThinkingText>
            )}
          </motion.span>
        </AnimatePresence>
      </span>
    </motion.div>
  );
}
