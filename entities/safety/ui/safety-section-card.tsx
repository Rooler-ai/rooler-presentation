import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

/** The raised card frame alone — for an element that can't be this component. */
export const safetyCardClassName = "rounded-xl border border-line bg-surface-card";

/**
 * A board / record page section card (list table, chart, facts, register…):
 * card surface, 12px radius, 20px side padding, and a 15px/600 title row with
 * an optional 13px note and a right-hand action. Tables that end with their own
 * footer row pass `className="pt-[18px] pb-2"`.
 */
export function SafetySectionCard({
  title,
  titleId,
  note,
  action,
  children,
  className,
  ...rest
}: {
  title?: ReactNode;
  /** `id` for the h2 — point `aria-labelledby` at it. */
  titleId?: string;
  /** 13px secondary line beside the title ("12 crashes", "updated monthly"). */
  note?: ReactNode;
  /** Right of the title — a link, chip or small button. */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
} & Omit<React.ComponentProps<"section">, "title" | "className" | "children">) {
  return (
    <section
      {...rest}
      className={cn("flex flex-col gap-3", safetyCardClassName, "px-5 py-[18px]", className)}
    >
      {title || note || action ? (
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
            {title ? (
              <h2 id={titleId} className="text-[15px]/6 font-semibold text-label">
                {title}
              </h2>
            ) : null}
            {note ? <p className="text-[13px]/5 text-label-secondary">{note}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}
