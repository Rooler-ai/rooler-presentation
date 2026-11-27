"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";

export function TruckMotionIndicator({
  state,
  duration,
}: {
  state: "moving" | "stopped" | "idling" | null;
  duration: number | null;
}) {
  if (!state) return null;

  const formatDuration = (minutes: number | null) => {
    if (!minutes) return "";
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  const getConfig = () => {
    switch (state) {
      case "moving":
        return {
          color: "text-emerald-500",
          bg: "bg-emerald-500",
          isPulse: true,
          label: "Moving",
        };
      case "stopped":
        return {
          color: "text-red-500",
          bg: "bg-red-500",
          isPulse: false,
          label: "Stopped",
        };
      case "idling":
        return {
          color: "text-amber-500",
          bg: "bg-amber-500",
          isPulse: true,
          label: "Idling",
        };
      default:
        return null;
    }
  };

  const config = getConfig();
  if (!config) return null;

  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex items-center gap-1">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              className={`${config.color} ${config.isPulse ? "animate-pulse" : ""}`}
              aria-hidden
            >
              <path
                d="M13 16V6C13 5.44772 13.4477 5 14 5H18L20 9V16M13 16H8M13 16H15.5M8 16C8 17.1046 7.10457 18 6 18C4.89543 18 4 17.1046 4 16M8 16C8 14.8954 7.10457 14 6 14C4.89543 14 4 14.8954 4 16M4 16V11L6 5H11V16M15.5 16C15.5 17.1046 16.3954 18 17.5 18C18.6046 18 19.5 17.1046 19.5 16M15.5 16C15.5 14.8954 16.3954 14 17.5 14C18.6046 14 19.5 14.8954 19.5 16"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div
              className={`h-1.5 w-1.5 rounded-full ${config.bg} ${config.isPulse ? "animate-pulse" : ""}`}
            />
          </div>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs">
          <div className="flex flex-col">
            <span className={`font-semibold ${config.color}`}>{config.label}</span>
            {duration ? (
              <span className="text-muted-foreground">for {formatDuration(duration)}</span>
            ) : null}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
