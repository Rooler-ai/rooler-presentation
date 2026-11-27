"use client";

import { ChevronDown } from "lucide-react";

import { cn } from "@/shared/lib/cn";
import { TableStatusDot } from "@/shared/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";

import type { EmployeeBalanceStatus } from "../model/employee-balance";
import {
  EmployeeBalanceStatusBadge,
  employeeBalanceStatusConfig,
} from "./employee-balance-status-badge";

export interface EmployeeBalanceStatusBadgeMenuProps {
  status: EmployeeBalanceStatus;
  /** Open → stage the Close confirm. */
  onClose: () => void;
  /** Closed → stage the Reopen confirm. */
  onReopen: () => void;
  /**
   * A closed balance with something still owed. With nothing left the backend
   * refuses to reopen (`409 paid_off`), so the badge is then just a badge.
   */
  canReopen: boolean;
  isPending?: boolean;
}

/**
 * In-cell balance status changer — the badge is the dropdown trigger (twin of
 * the driver balance one). Open → "Close balance", closed → "Reopen". Both
 * actions defer to a confirm popup owned by the caller.
 */
export function EmployeeBalanceStatusBadgeMenu({
  status,
  onClose,
  onReopen,
  canReopen,
  isPending,
}: EmployeeBalanceStatusBadgeMenuProps) {
  const isOpen = status === "open";
  // Paid off and closed: no step is left to offer.
  if (!isOpen && !canReopen) return <EmployeeBalanceStatusBadge status={status} />;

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
        <EmployeeBalanceStatusBadge status={status} />
        <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-40" onClick={(e) => e.stopPropagation()}>
        {isOpen ? (
          <DropdownMenuItem onSelect={onClose}>
            <TableStatusDot
              color={employeeBalanceStatusConfig("closed").dotColor}
              className="shrink-0"
            />
            Close balance
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={onReopen}>
            <TableStatusDot
              color={employeeBalanceStatusConfig("open").dotColor}
              className="shrink-0"
            />
            Reopen
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
