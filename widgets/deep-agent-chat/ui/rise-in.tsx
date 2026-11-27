"use client";

/**
 * The new-thread screen's second beat: the composer bar lands first (it morphs
 * from the thread's bottom bar), then what sits under it — the starter chips,
 * the "Needs attention" card — rises into place, a little later each, so the
 * screen is built rather than switched. Nothing moves under reduced motion.
 */
import { motion, useReducedMotion, type Transition } from "motion/react";
import type { ReactNode } from "react";

const RISE: Transition = { duration: 0.3, ease: "easeOut" };

export function RiseIn({
  delay = 0,
  className,
  children,
}: {
  /** Seconds after mount — stagger the rows under the bar. */
  delay?: number;
  className?: string;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...RISE, delay }}
    >
      {children}
    </motion.div>
  );
}
