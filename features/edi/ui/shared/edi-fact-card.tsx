import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

export interface EdiFact {
  label: string;
  value: ReactNode;
  /**
   * The value renders its own control (a picker, a toggle) rather than text, so
   * it is placed bare — the truncating text wrapper would clip a trigger
   * instead of sizing it.
   */
  control?: boolean;
}

const dash = (value: ReactNode): ReactNode =>
  value === null || value === undefined || value === "" ? "—" : value;

export interface EdiFactCardProps {
  title: string;
  facts: EdiFact[];
  className?: string;
}

/**
 * A titled card of label/value facts, two to a row (Figma 3446:43956): the
 * title on the card ground, then 62px cells divided by hairlines.
 *
 * An odd last fact spans both columns rather than leaving a bordered half-row
 * dangling — the design only ever draws even counts, but the data does not
 * promise that.
 */
export function EdiFactCard({ title, facts, className }: EdiFactCardProps) {
  return (
    <section className={cn("overflow-hidden rounded-xl border border-line bg-surface", className)}>
      <h3 className="border-b border-line bg-surface-card p-3 text-base/6 font-semibold text-label">
        {title}
      </h3>
      <div className="grid grid-cols-2">
        {facts.map((fact, index) => {
          const isLastOdd = index === facts.length - 1 && index % 2 === 0;
          return (
            <div
              key={fact.label}
              className={cn(
                "flex h-[62px] min-w-0 flex-col justify-center gap-0.5 px-3 py-2",
                index >= 2 && "border-t border-line",
                index % 2 === 0 && !isLastOdd && "border-r border-line",
                isLastOdd && "col-span-2",
              )}
            >
              <span className="text-sm/5 font-medium text-label-tertiary">{fact.label}</span>
              {fact.control ? (
                <div className="-ml-2 min-w-0">{fact.value}</div>
              ) : (
                <span className="truncate text-sm/5 font-semibold text-label">
                  {dash(fact.value)}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
