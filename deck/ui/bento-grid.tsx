"use client";
/**
 * Magic UI's Bento Grid (magicui.design/docs/components/bento-grid), set in
 * Rooler's tokens and type, and driven by the clicker instead of the pointer:
 * the card being talked about takes Magic UI's hover state (its text lifts,
 * the surface darkens a touch) while the others step back.
 */
import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";
import { motion } from "motion/react";
import { cn } from "@/shared/lib/cn";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export function BentoGrid({ children, className, ...props }: ComponentPropsWithoutRef<"div">) {
  return (
    <div className={cn("grid w-full grid-cols-3 gap-5", className)} {...props}>
      {children}
    </div>
  );
}

type BentoCardProps = {
  name: string;
  description: string;
  Icon?: ElementType<{ className?: string }>;
  /** The visual: a crop of the real screen. */
  background: ReactNode;
  className?: string;
  /** null = nothing selected; true = this card is being talked about. */
  active?: boolean | null;
  /** Entrance order inside the grid. */
  index?: number;
};

export function BentoCard({ name, description, Icon, background, className, active = null, index = 0 }: BentoCardProps) {
  const dimmed = active === false;
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: dimmed ? 0.42 : 1, y: 0, scale: active ? 1.012 : 1 }}
      transition={{
        duration: 0.7,
        ease: EASE_OUT,
        delay: active === null ? ([0, 0.06, 0.14, 0.18][index] ?? 0.2) : 0,
        opacity: { duration: 0.45, ease: EASE_OUT },
      }}
      className={cn(
        "relative flex flex-col justify-end overflow-hidden rounded-[22px] bg-surface",
        "[box-shadow:0_0_0_1px_rgba(0,0,0,.04),0_2px_4px_rgba(0,0,0,.04),0_16px_40px_-12px_rgba(0,0,0,.10)]",
        className,
      )}
    >
      {/* The visual fills the card; the copy sits over its faded lower edge. */}
      <div className="absolute inset-0">{background}</div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[46%] bg-gradient-to-t from-surface from-40% via-surface/85 to-transparent" />
      <motion.div
        className="relative z-10 flex flex-col gap-1.5 px-8 pt-8 pb-7"
        animate={{ y: active ? -6 : 0 }}
        transition={{ duration: 0.5, ease: EASE_OUT }}
      >
        {Icon && <Icon className="mb-1 size-9 text-label-secondary" />}
        <h3 className="text-[28px]/[1.15] font-medium tracking-[-0.02em] text-label">{name}</h3>
        <p className="max-w-[520px] text-[18px]/[1.45] text-label-secondary">{description}</p>
      </motion.div>
    </motion.div>
  );
}

/** Slide heading in Rooler's display type. */
export function Heading({ eyebrow, title, lead, className }: { eyebrow: string; title: ReactNode; lead?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-end justify-between gap-20", className)}>
      <div>
        <p className="flex items-center gap-2.5 font-mono text-[14px] tracking-[0.14em] text-label-tertiary uppercase">
          <span className="size-1.5 rounded-full bg-primary" />
          {eyebrow}
        </p>
        <h2 className="mt-4 text-[64px]/[1.02] font-medium tracking-[-0.035em] text-label">{title}</h2>
      </div>
      {lead && <p className="max-w-[560px] pb-2 text-[21px]/[1.5] text-pretty text-label-secondary">{lead}</p>}
    </div>
  );
}
