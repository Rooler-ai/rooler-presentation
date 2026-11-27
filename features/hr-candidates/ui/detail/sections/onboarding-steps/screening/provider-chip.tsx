"use client";

import { IconBuilding07 } from "@/shared/ui/icons";

/**
 * Who runs a check (Figma 5494:93233): a 14px building and the vendor's name
 * on a 12px-radius chip on the card surface. No vendor can be connected yet
 * (`provider` is always null — BAC-456), so today the chip never shows.
 */
export const ProviderChip = ({ provider }: { provider: string }) => (
  <span className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface-card px-2 py-0.5 text-xs/5 font-medium text-label-secondary">
    <IconBuilding07 className="size-3.5 shrink-0" aria-hidden="true" />
    {provider}
  </span>
);
