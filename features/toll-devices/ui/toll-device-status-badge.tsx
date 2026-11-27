"use client";

import { OutlineStatusBadge } from "@/shared/ui/outline-status-badge";
import type { TollDeviceStatus } from "@/shared/api/generated/models";

import { TOLL_DEVICE_STATUS_ACCENTS, TOLL_DEVICE_STATUS_LABELS } from "../model/labels";

export function TollDeviceStatusBadge({ status }: { status: TollDeviceStatus }) {
  const accent = TOLL_DEVICE_STATUS_ACCENTS[status];
  const Icon = accent?.icon;
  return (
    <OutlineStatusBadge
      label={TOLL_DEVICE_STATUS_LABELS[status] ?? status}
      className={accent?.textClassName}
      icon={Icon}
    />
  );
}
