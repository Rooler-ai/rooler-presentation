"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";
import { IconAlertTriangle } from "@/shared/ui/icons";

/**
 * The compliance flags a backend computed for the row — a missing or expiring
 * document, one string per area, most severe first. Trailers ship
 * registration/insurance warnings; drivers ship CDL and medical-card ones.
 *
 * The cell shows only the count: a row that lists three warnings in full is
 * unreadable at list density, and the strings are already whole sentences. The
 * tooltip carries them verbatim, so nothing here re-words or re-ranks what the
 * backend decided.
 */
export function TableWarningsCell({ warnings }: { warnings: string[] }) {
  if (!warnings.length) return <span className="text-sm text-muted-foreground">—</span>;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex h-6 cursor-default items-center gap-1.5 rounded-[14px] bg-red-50 px-2.5 text-xs/[18px] font-medium text-red-600">
            <IconAlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
            {warnings.length}
          </span>
        </TooltipTrigger>
        <TooltipContent className="max-w-[260px]">
          <ul className="flex list-disc flex-col gap-0.5 pl-3.5">
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
