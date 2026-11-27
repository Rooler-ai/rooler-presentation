import type { ReactNode } from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconInfoCircle } from "@/shared/ui/icons";

/**
 * The 16px info circle beside a rail panel's title (Figma 6486:123840): the
 * panel's explanation, kept out of the panel itself, in a tooltip.
 */
export function RailInfoTip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-lg text-label-secondary hover:bg-surface-tertiary hover:text-label data-[state=open]:bg-surface-tertiary"
        >
          <IconInfoCircle className="size-4" aria-hidden />
        </button>
      </TooltipTrigger>
      <TooltipContent className="flex max-w-xs flex-col gap-2 text-left">{children}</TooltipContent>
    </Tooltip>
  );
}
