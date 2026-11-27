import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/cn";

/** The white 20px-radius block every public page is built from (Figma 5675:81001). */
export function PublicCard({ className, ...props }: ComponentProps<"section">) {
  return (
    <section className={cn("rounded-[20px] bg-surface p-3 shadow-card", className)} {...props} />
  );
}
