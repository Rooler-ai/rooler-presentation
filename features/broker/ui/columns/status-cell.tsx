"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { showErrorToast, showSuccessToast, TableStatusDot } from "@/shared/ui";
import {
  getBrokerStatusColor,
  BROKER_STATUS_OPTIONS,
  useUpdateBrokerMutation,
} from "@/entities/broker";
import type { BrokerStatus } from "@/shared/api/generated/models";
import { getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";

interface StatusCellProps {
  brokerUuid: string;
  /** Display label ("Active") — the row carries the formatted value. */
  status: string;
}

/**
 * In-table status editor: the same PATCH the detail view issues, straight from
 * the row. Labels are the api values title-cased, so lowercase folds them back.
 */
export function StatusCell({ brokerUuid, status }: StatusCellProps) {
  const updateMutation = useUpdateBrokerMutation();
  const canUpdate = useCan(PERMISSIONS.BROKER_UPDATE);

  const handleChange = async (label: string) => {
    if (label === status) return;
    try {
      await updateMutation.mutateAsync({
        uuid: brokerUuid,
        data: { status: label.toLowerCase() as BrokerStatus },
      });
      showSuccessToast(`Status updated to ${label}`);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  if (!canUpdate) {
    return (
      <div className="flex h-8 items-center gap-2 px-3">
        <TableStatusDot color={getBrokerStatusColor(status)} />
        <span className="text-sm">{status}</span>
      </div>
    );
  }

  return (
    <Select
      value={status}
      onValueChange={(label) => void handleChange(label)}
      disabled={updateMutation.isPending}
    >
      <SelectTrigger className="w-full h-8 border-none shadow-none">
        <SelectValue>
          <div className="flex items-center gap-2">
            <TableStatusDot color={getBrokerStatusColor(status)} />
            <span className="text-sm">{status}</span>
          </div>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {BROKER_STATUS_OPTIONS.map((opt) => (
          <SelectItem key={opt} value={opt}>
            <div className="flex items-center gap-2">
              <TableStatusDot color={getBrokerStatusColor(opt)} />
              <span>{opt}</span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
