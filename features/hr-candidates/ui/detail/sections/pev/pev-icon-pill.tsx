"use client";

import type { ComponentType } from "react";

import { cn } from "@/shared/lib/cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

/**
 * The PEV tab's icon-only pill (Figma 5602:84964 / 5602:84975): a 24px
 * outline pill, 8px radius, a 16px glyph — a download or a preview beside the
 * status pills, named in its tooltip. While its file is on the way it stays
 * focusable and inert.
 */
export function PevIconPill({
  icon: Icon,
  label,
  onClick,
  pending = false,
}: {
  icon: ComponentType<{ className?: string }>;
  /** The accessible name — "Download the investigation file". */
  label: string;
  onClick: () => void;
  pending?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          aria-busy={pending || undefined}
          aria-disabled={pending || undefined}
          onClick={pending ? (event) => event.preventDefault() : onClick}
          className={cn(
            "flex h-6 shrink-0 items-center rounded-md border border-line bg-surface px-2 text-label outline-none focus-visible:ring-2 focus-visible:ring-primary",
            pending ? "cursor-default opacity-50" : "cursor-pointer hover:bg-surface-secondary",
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
