"use client";

import { ChevronDown } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { TableStatusDot } from "@/shared/ui";
import { cn } from "@/shared/lib/cn";
import { BalanceStatus, type BalanceStatus as Status } from "@/shared/api/generated/models";

import { DRIVER_BALANCE_STATUS_CONFIG } from "../model/status-config";
import { DriverBalanceStatusBadge } from "./driver-balance-status-badge";

export interface DriverBalanceStatusBadgeMenuProps {
  status: Status;
  /** Open → stage the Close dialog (confirm + optional notes). */
  onClose: () => void;
  /** Closed → stage the Reopen confirm. */
  onReopen: () => void;
  isPending?: boolean;
}

/**
 * In-cell balance status changer — the badge is the dropdown trigger (twin of
 * the run-settlement badge menu, since removed). Open → "Close balance", closed → "Reopen". Both
 * actions defer to a confirm popup owned by the caller.
 */
export function DriverBalanceStatusBadgeMenu({
  status,
  onClose,
  onReopen,
  isPending,
}: DriverBalanceStatusBadgeMenuProps) {
  const isOpen = status === BalanceStatus.open;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={isPending}
        aria-label="Change balance status"
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "inline-flex items-center gap-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring",
          "cursor-pointer transition-opacity hover:opacity-80 disabled:cursor-default disabled:opacity-50",
        )}
      >
        <DriverBalanceStatusBadge status={status} />
        <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-40">
        {isOpen ? (
          <DropdownMenuItem onSelect={onClose}>
            <TableStatusDot
              color={DRIVER_BALANCE_STATUS_CONFIG[BalanceStatus.closed].dotColor}
              className="shrink-0"
            />
            Close balance
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={onReopen}>
            <TableStatusDot
              color={DRIVER_BALANCE_STATUS_CONFIG[BalanceStatus.open].dotColor}
              className="shrink-0"
            />
            Reopen
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
