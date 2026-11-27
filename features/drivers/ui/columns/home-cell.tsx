"use client";

import { TruncatedText } from "@/shared/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import { Text } from "./text-cell";

/**
 * Where the driver lives as `City, ST` — what dispatch asks for and the export
 * view carries. The street is its own column; the whole formatted address
 * (postal code included) is in the app's tooltip whenever it says more.
 */
export function HomeCell({
  city,
  state,
  fullAddress,
}: {
  city: string;
  state: string;
  fullAddress: string;
}) {
  const cityState = [city, state].filter(Boolean).join(", ");
  const value = cityState || fullAddress;
  if (!value) return <Text value={null} />;
  if (!fullAddress || fullAddress === value) {
    return <TruncatedText className="text-sm">{value}</TruncatedText>;
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="block min-w-0 truncate text-sm">{value}</span>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-xs">
        {fullAddress}
      </TooltipContent>
    </Tooltip>
  );
}
