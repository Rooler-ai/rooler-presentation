"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { TableStatusDot } from "@/shared/ui";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  TRAILER_STATUS_CONFIG,
  getTrailerStatusColor,
  labelToApiStatus,
} from "../../model/status-config";

interface TrailerStatusCellProps {
  value: string;
  trailerId: string;
  onUpdateStatus: (id: string, apiStatus: string) => void;
}

export function TrailerStatusCell({ value, trailerId, onUpdateStatus }: TrailerStatusCellProps) {
  const canUpdateTrailer = useCan(PERMISSIONS.TRAILER_UPDATE);
  const color = getTrailerStatusColor(value);

  if (!canUpdateTrailer) {
    return (
      <div className="flex h-8 items-center gap-2 px-3">
        <TableStatusDot color={color} />
        <span className="text-sm">{value}</span>
      </div>
    );
  }

  return (
    <Select
      value={value}
      onValueChange={(newLabel) => onUpdateStatus(trailerId, labelToApiStatus(newLabel))}
    >
      <SelectTrigger className="w-full h-8 border-none shadow-none">
        <SelectValue>
          <div className="flex items-center gap-2">
            <TableStatusDot color={color} />
            <span className="text-sm">{value}</span>
          </div>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {TRAILER_STATUS_CONFIG.map((entry) => (
          <SelectItem key={entry.apiValue} value={entry.label}>
            <div className="flex items-center gap-2">
              <TableStatusDot color={entry.color} />
              <span>{entry.label}</span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
