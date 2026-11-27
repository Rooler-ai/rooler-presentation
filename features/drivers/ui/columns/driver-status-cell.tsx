"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { TableStatusDot } from "@/shared/ui";
import { useUpdateDriverMutation } from "../../hooks/use-driver-mutations";
import { DRIVER_STATUS_CONFIG, getDriverStatusInfo } from "../../model/status-config";
import type { DriverStatus } from "@/shared/api/generated/models";

interface DriverStatusCellProps {
  driverId: string;
  status: string;
  disabled?: boolean;
}

export function DriverStatusCell({ driverId, status, disabled }: DriverStatusCellProps) {
  const { mutate } = useUpdateDriverMutation();
  const { color, label } = getDriverStatusInfo(status);

  const handleChange = (newStatus: string) => {
    mutate({ uuid: driverId, data: { driver_status: newStatus as DriverStatus } });
  };

  return (
    <Select value={status} onValueChange={handleChange} disabled={disabled}>
      <SelectTrigger className="w-full h-8 border-none shadow-none">
        <SelectValue>
          <div className="flex items-center gap-2">
            <TableStatusDot color={color} className="shrink-0" />
            <span className="text-sm">{label}</span>
          </div>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {DRIVER_STATUS_CONFIG.map((s) => {
          const info = getDriverStatusInfo(s.value);
          return (
            <SelectItem key={s.value} value={s.value}>
              <div className="flex items-center gap-2">
                <TableStatusDot color={info.color} className="shrink-0" />
                <span>{info.label}</span>
              </div>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
