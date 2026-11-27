import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

/**
 * Section heading of the invoice-line page (Figma 2819:48883): 18px semibold,
 * the same weight the `InfoGridCard` titles use. Not `DetailSectionHeading` —
 * that is the older uppercase micro-label the detail drawers used.
 */
export function ArInvoiceLineHeading({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <h2 className={cn("text-lg/6 font-semibold text-label", className)}>{children}</h2>;
}

/**
 * One white band of the invoice-line page body. Bands are separated by the
 * 4px secondary-background gutter the detail pages share (claim, candidate).
 */
export function ArInvoiceLineSection({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("flex flex-col bg-surface px-4 py-3", className)}>{children}</section>
  );
}
