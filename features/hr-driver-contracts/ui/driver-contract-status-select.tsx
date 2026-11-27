"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { TableStatusDot } from "@/shared/ui";
import type { ContractStatus } from "@/shared/api/generated/models";

import {
  DRIVER_CONTRACT_STATUS_CONFIG,
  DRIVER_CONTRACT_STATUS_VALUES,
} from "../model/status-config";

export interface DriverContractStatusSelectProps {
  status: ContractStatus;
  /** Apply a new status via PATCH. Skipped when the value is unchanged. */
  onChange: (target: ContractStatus) => void;
  disabled?: boolean;
}

/**
 * Standard AR-style status changer (colored dot + label) for a driver contract.
 * Every `ContractStatus` is a valid PATCH target, so the select offers them all
 * and applies the choice immediately.
 */
export function DriverContractStatusSelect({
  status,
  onChange,
  disabled,
}: DriverContractStatusSelectProps) {
  const current = DRIVER_CONTRACT_STATUS_CONFIG[status];

  return (
    <Select
      value={status}
      onValueChange={(value) => {
        const next = value as ContractStatus;
        if (next !== status) onChange(next);
      }}
      disabled={disabled}
    >
      <SelectTrigger
        aria-label="Change contract status"
        className="h-8 w-fit min-w-0 border-none shadow-none"
      >
        <SelectValue>
          <div className="flex min-w-0 items-center gap-2">
            <TableStatusDot color={current.dotColor} className="shrink-0" />
            <span className="truncate text-sm font-medium">{current.label}</span>
          </div>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {DRIVER_CONTRACT_STATUS_VALUES.map((value) => {
          const config = DRIVER_CONTRACT_STATUS_CONFIG[value];
          return (
            <SelectItem key={value} value={value}>
              <div className="flex items-center gap-2">
                <TableStatusDot color={config.dotColor} className="shrink-0" />
                <span>{config.label}</span>
              </div>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
