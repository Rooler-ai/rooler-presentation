import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { IconInfoCircle } from "@/shared/ui/icons";

/**
 * The orange one-liner a block shows while its backend isn't there yet (the
 * user's call on E-sign's Send, 2026-11-04: shown to users on purpose, not
 * hidden behind a flag). The block's feature keeps the constant that flips
 * it off and names the ticket in the mock-data inventory.
 */
export function PendingBackendNotice({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      role="status"
      className={cn(
        "flex items-start gap-2 rounded-xl bg-accent-orange/10 px-3 py-2.5 text-[13px]/5 font-medium text-accent-orange",
        className,
      )}
    >
      <IconInfoCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
