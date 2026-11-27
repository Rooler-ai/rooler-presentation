"use client";

import type { TollDeviceRead } from "@/shared/api/generated/models";

import { TOLL_DEVICE_PROVIDER_LABELS } from "../model/labels";
import { TollDeviceAssignmentHistory } from "./toll-device-assignment-history";
import { TollDeviceStatusBadge } from "./toll-device-status-badge";

const dash = (value: string | null | undefined): string =>
  value && value.trim() !== "" ? value : "—";

/**
 * Right rail of the transponder page — the fuel card page's `FuelCardSidePanel`
 * pattern, minus the card face (a transponder has nothing to visualize). The
 * facts strip carries what the card visual would otherwise show, then the
 * mount history underneath. No Notes/Files here — neither owner type exists
 * for toll devices on the backend yet, unlike `fuel_cards`.
 */
export function TollDeviceSidePanel({ device }: { device: TollDeviceRead }) {
  return (
    <div className="flex min-h-0 w-full flex-col">
      <section className="flex shrink-0 flex-col gap-3 border-b border-line px-4 pt-3 pb-4">
        <div className="flex items-end justify-between">
          <h2 className="text-lg leading-6 font-semibold text-label">Device info</h2>
          <TollDeviceStatusBadge status={device.status} />
        </div>
        <div className="h-px w-full bg-line" />

        <dl className="flex flex-col gap-1 rounded-[20px] border border-line px-4 py-3 text-sm leading-5 font-medium">
          <div className="flex items-center gap-4">
            <dt className="w-[130px] shrink-0 text-label-secondary">Provider :</dt>
            <dd className="text-label">
              {TOLL_DEVICE_PROVIDER_LABELS[device.provider] ?? device.provider}
            </dd>
          </div>
          <div className="flex items-center gap-4">
            <dt className="w-[130px] shrink-0 text-label-secondary">Transponder :</dt>
            <dd className="font-mono text-label">{device.device_number}</dd>
          </div>
          <div className="flex items-center gap-4">
            <dt className="w-[130px] shrink-0 text-label-secondary">Nickname :</dt>
            <dd className="text-label">{dash(device.nickname)}</dd>
          </div>
          <div className="flex items-center gap-4">
            <dt className="w-[130px] shrink-0 text-label-secondary">Mounted on :</dt>
            <dd className="text-label">{dash(device.current_truck?.truck_number)}</dd>
          </div>
          <div className="flex items-center gap-4">
            <dt className="w-[130px] shrink-0 text-label-secondary">Driver :</dt>
            <dd className="text-label">{dash(device.current_driver?.name)}</dd>
          </div>
          <div className="flex items-center gap-4">
            <dt className="w-[130px] shrink-0 text-label-secondary">billable :</dt>
            <dd className="text-label">{device.billable ? "True" : "False"}</dd>
          </div>
          <div className="flex items-center gap-4">
            <dt className="w-[130px] shrink-0 text-label-secondary">active :</dt>
            <dd className="text-label">{device.is_active ? "True" : "False"}</dd>
          </div>
        </dl>
      </section>

      <section className="flex min-h-0 flex-1 flex-col gap-3 px-4 pt-3 pb-4">
        <h3 className="text-sm font-semibold text-label">Mount history</h3>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <TollDeviceAssignmentHistory scope={{ by: "device", uuid: device.uuid }} />
        </div>
      </section>
    </div>
  );
}
