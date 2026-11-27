"use client";

import * as React from "react";

import { cn } from "@/shared/lib/cn";

export type DetailSectionHeadingProps = {
  children: React.ReactNode;
  id?: string;
  className?: string;
  as?: "h2" | "h3";
};

/** Заголовок блока внутри detail (General, Contact, …) — единые отступы и типографика. */
export const DetailSectionHeading = ({
  children,
  id,
  className,
  as: Comp = "h3",
}: DetailSectionHeadingProps) => {
  return (
    <Comp
      id={id}
      className={cn(
        "mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#333]",
        className,
      )}
    >
      {children}
    </Comp>
  );
};
