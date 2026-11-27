"use client";

import { Send } from "lucide-react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { getErrorMessage } from "@/shared/lib/errors";

import { useLoadStatusOptionsQuery } from "../../hooks/use-load-status-options-query";
import { useSendLoadStatusMutation } from "../../hooks/use-load-edi-mutations";

export interface EdiLoadStatusPanelProps {
  loadUuid: string;
}

const transitionLabel = (waypointType: string, transition: string): string =>
  `${waypointType === "pickup" ? "Pickup" : waypointType === "dropoff" ? "Dropoff" : waypointType} — ${
    transition === "arrived" ? "Arrived" : transition === "completed" ? "Completed" : transition
  }`;

/**
 * Which 214s this load can send, and which already went. Explicit action —
 * nothing sends a status automatically, and re-sending an already-sent
 * milestone is rejected by a uniqueness constraint, so the button just
 * disables instead of erroring.
 */
export function EdiLoadStatusPanel({ loadUuid }: EdiLoadStatusPanelProps) {
  const { data: options, isLoading, isError } = useLoadStatusOptionsQuery(loadUuid);
  const sendMutation = useSendLoadStatusMutation();
  const canSend = useCan(PERMISSIONS.EDI_TRANSACTION_CREATE);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    );
  }

  if (isError || !options) {
    return (
      <p className="text-sm text-label-secondary">
        Couldn&apos;t load status options for this load.
      </p>
    );
  }

  if (!options.edi_enabled) {
    return (
      <p className="text-sm text-label-secondary">
        This load has no EDI partner — there&apos;s no counterparty expecting status messages.
      </p>
    );
  }

  const handleSend = async (waypointUuid: string, transition: string) => {
    try {
      await sendMutation.mutateAsync({
        loadUuid,
        data: { waypoint_uuid: waypointUuid, transition },
      });
      showSuccessToast("Status sent");
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {(options.options ?? []).map((option) => {
        const disabled =
          !canSend || option.already_sent || !option.timestamp_available || sendMutation.isPending;
        const button = (
          <Button
            key={`${option.waypoint_uuid}-${option.transition}`}
            size="sm"
            variant={option.already_sent ? "outline" : "default"}
            disabled={disabled}
            onClick={() => void handleSend(option.waypoint_uuid, option.transition)}
            className="justify-between gap-3"
          >
            <span className="flex items-center gap-2">
              <Send className="h-3.5 w-3.5" />
              Stop {option.order} · {transitionLabel(option.waypoint_type, option.transition)}
            </span>
            <span className="font-mono text-xs opacity-70">{option.status_code}</span>
          </Button>
        );

        if (!option.already_sent && option.timestamp_available) return button;

        return (
          <Tooltip key={`${option.waypoint_uuid}-${option.transition}`}>
            <TooltipTrigger asChild>{button}</TooltipTrigger>
            <TooltipContent>
              {option.already_sent
                ? "Already sent"
                : "No recorded time for this milestone yet — nothing to report"}
            </TooltipContent>
          </Tooltip>
        );
      })}
      {!options.options?.length ? (
        <p className="text-sm text-label-secondary">No sendable milestones yet.</p>
      ) : null}
    </div>
  );
}
