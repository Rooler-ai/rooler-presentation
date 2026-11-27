"use client";

/**
 * The soft primary glow behind the new-thread screen (Figma 4661:89219: a
 * 876×524 ellipse, primary at 5%, blurred 50px). It fades in while growing from 40% to
 * its size when the screen opens, then drifts and breathes on a slow endless
 * loop — enough to feel alive, never enough to pull the eye. Both stand still
 * for people who ask for reduced motion.
 */
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/shared/lib/cn";

const DRIFT_SECONDS = 18;
/** The entrance: zoom in from 40% while fading in, a touch slower than the hero block. */
const ENTRANCE = { duration: 0.9, ease: "easeOut" } as const;

export function AmbientGlow({ className }: { className?: string }) {
  const reduceMotion = useReducedMotion();

  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden",
        className,
      )}
    >
      {/* Two layers: the outer one plays the entrance once, the inner one loops the drift —
          one element cannot run a one-off and an endless animation on the same properties. */}
      <motion.div
        className="flex shrink-0 items-center justify-center"
        initial={reduceMotion ? false : { opacity: 0, scale: 0.4 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={ENTRANCE}
      >
        <motion.div
          className="h-[524px] w-[876px] max-w-[120%] shrink-0 rounded-full bg-primary/5 blur-[50px]"
          animate={
            reduceMotion
              ? undefined
              : {
                  x: [0, 48, -36, 0],
                  y: [0, -28, 22, 0],
                  scale: [1, 1.08, 0.95, 1],
                  opacity: [1, 0.8, 1, 1],
                }
          }
          transition={{ duration: DRIFT_SECONDS, ease: "easeInOut", repeat: Infinity }}
        />
      </motion.div>
    </div>
  );
}
