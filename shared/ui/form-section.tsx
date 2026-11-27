"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

export interface FormSectionProps {
  title: string;
  children: ReactNode;
  className?: string;
}

/**
 * Titled group of form fields — keeps a long create/edit drawer scannable.
 * Pair with `grid gap-6` on the drawer body so the sections breathe.
 */
export function FormSection({ title, children, className }: FormSectionProps) {
  return (
    <section className={cn("grid gap-3", className)}>
      <h3 className="border-b pb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}
