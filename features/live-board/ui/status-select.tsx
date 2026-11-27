"use client";

import { useChangeLiveBoardStatusMutation } from "../hooks/use-live-board-query";
import type { AllowedDriverStatus } from "@/features/live-board/model/types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

import { showErrorToast } from "@/shared/ui/toast-helpers";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useEffect, useState } from "react";
import { getErrorMessage } from "@/shared/lib/errors";
import type { PendingStatusChange, ReservedLoad } from "../model/dispatch";
import { PendingStatusBadge } from "./pending-status";
import { useIsDataGridSpreadsheetCell } from "@/shared/ui/data-grid-table";

/** Синхрон с legacy `components/dispatch-table.tsx` (колонка status, ~676). */
const statusConfig = [
  { value: "READY", label: "Ready", color: "#050303", selectable: true },
  { value: "RE_UPDATE", label: "Re Update", color: "#f59e0b", selectable: true },
  { value: "HOLD_FOR_LOAD", label: "Hold For Load", color: "#6b7280", selectable: true },
  { value: "REST", label: "Rest", color: "#ef4444", selectable: true },
  { value: "HOME", label: "Home", color: "#ec4899", selectable: true },
  { value: "VACATION", label: "Vacation", color: "#8b5cf6", selectable: true },
  { value: "SHOP", label: "Shop", color: "#E48F39", selectable: true },
  { value: "DISPATCHED", label: "Dispatched", color: "#F9E4B0", selectable: true },
  { value: "ENROUTE", label: "Enroute", color: "#105293", selectable: true },
  { value: "COVERED", label: "Covered", color: "#FCFA03", selectable: false },
  { value: "RESERVED", label: "Reserved", color: "#0b8a08", selectable: false },
] as const;

const pickLoadUuidForMutation = (
  loadId: string | undefined,
  nextStatusUpper: string,
  reservedLoads: readonly ReservedLoad[],
): string | undefined => {
  const trimmed = loadId?.trim();
  if (trimmed) return trimmed;
  const u = nextStatusUpper.toUpperCase();
  // Parked (on_hold) loads are in the array since c2bb79b but are not
  // promotable — only a lone active reservation is unambiguous.
  const active = reservedLoads.filter((rl) => !rl.onHold);
  if ((u === "DISPATCHED" || u === "ENROUTE") && active.length === 1) {
    const first = active[0];
    if (first) return first.uuid;
  }
  return undefined;
};

/**
 * Readable text over a status fill: the sheet paints the whole cell in the
 * status colour, and the palette runs from near-black (Ready) to bright yellow
 * (Covered). Rec. 601 luminance picks white or near-black per colour.
 */
const contrastTextColor = (hex: string): string => {
  const value = hex.replace("#", "");
  const full =
    value.length === 3
      ? value
          .split("")
          .map((c) => c + c)
          .join("")
      : value;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return "#ffffff";
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#111827" : "#ffffff";
};

/** The 8px status dot the Status cell and its dropdown use (also the "Status order" settings page). */
export const StatusDot = ({ color }: { color?: string }) => (
  <svg
    width="8"
    height="8"
    fill={color || "currentColor"}
    viewBox="0 0 8 8"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden
    data-status-dot=""
  >
    <circle cx="4" cy="4" r="4" />
  </svg>
);

/** Colour of one driver status, or the neutral grey for an unknown one. */
export const getStatusColor = (status: string): string =>
  statusConfig.find((s) => s.value === status?.toUpperCase())?.color || "#6b7280";

/**
 * Fill for this status as a spreadsheet cell (`meta.spreadsheetCellFill`): the
 * status colour with text that stays readable on it.
 */
export const getStatusCellFill = (status: string): { background: string; color: string } => {
  const background = getStatusColor(status);
  return { background, color: contrastTextColor(background) };
};

export function StatusSelect({
  status: initialStatus,
  driverId,
  loadId,
  reservedLoads = [],
  disabled = false,
  pending = null,
}: {
  status: string;
  driverId: string;
  loadId?: string;
  reservedLoads?: readonly ReservedLoad[];
  /** Locked while a driver status change awaits dispatcher approval on this row. */
  disabled?: boolean;
  /** Folds the Approval column's badge into this cell (FRONTEND-122) instead of
   * reserving a dedicated column that's empty for the vast majority of rows. */
  pending?: PendingStatusChange | null;
}) {
  const normalized = initialStatus?.toUpperCase() || "READY";
  const [internalStatus, setInternalStatus] = useState(normalized);
  const { mutateAsync } = useChangeLiveBoardStatusMutation();
  // Dispatcher-side status change — the cell stays a readout without it.
  // Gated on `load:update`: `load:request_status_change` is the driver-app
  // right (see the catalog description) and no office role holds it, which
  // left every dispatcher with a read-only cell.
  const canChangeStatus = useCan(PERMISSIONS.LOAD_UPDATE);

  useEffect(() => {
    setInternalStatus(initialStatus?.toUpperCase() || "READY");
  }, [initialStatus, driverId]);

  const handleStatusChange = async (newStatus: string) => {
    // Optimistic: the cell already shows the new status, so success is silent —
    // only a failure speaks up (and puts the old value back).
    setInternalStatus(newStatus);

    try {
      const loadUuid = pickLoadUuidForMutation(loadId, newStatus, reservedLoads);
      await mutateAsync({
        driver_uuid: driverId,
        new_status: newStatus.toLowerCase() as AllowedDriverStatus,
        ...(loadUuid ? { load_uuid: loadUuid } : {}),
      });
    } catch (e) {
      setInternalStatus(normalized);
      showErrorToast(getErrorMessage(e));
    }
  };

  const color = getStatusColor(internalStatus);
  const isSpreadsheetCell = useIsDataGridSpreadsheetCell();

  return (
    // `data-sheet-fill-host`: in spreadsheet mode this wrapper — not the
    // trigger — is what stretches over the cell the sheet painted, so the
    // trigger's own `inset: 0` has a full-height box to resolve against.
    <div data-sheet-fill-host="" className="relative w-full">
      {canChangeStatus ? (
        <Select value={internalStatus} onValueChange={handleStatusChange} disabled={disabled}>
          {/* `data-sheet-fill` is inert in the native grid; in spreadsheet mode it
              stretches this trigger over the cell the sheet has already painted in
              the status colour (see `spreadsheet.css`). */}
          <SelectTrigger
            data-sheet-fill=""
            className="w-full h-8 border-none bg-transparent shadow-none focus:ring-0 data-[state=open]:bg-accent/50 rounded-md"
          >
            <SelectValue>
              <div className="flex items-center gap-2">
                <StatusDot color={color} />
                <span className="text-sm font-medium">{internalStatus.replace(/_/g, " ")}</span>
              </div>
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {statusConfig.map((s) => (
              <SelectItem key={s.value} value={s.value} disabled={!s.selectable}>
                <div className="flex items-center gap-2">
                  <StatusDot color={s.color} />
                  <span>{s.label}</span>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <div data-sheet-fill="" className="flex h-8 w-full items-center gap-2 rounded-md px-3">
          <StatusDot color={color} />
          <span className="text-sm font-medium">{internalStatus.replace(/_/g, " ")}</span>
        </div>
      )}
      {/* Grid mode gets the row's floating card instead (see
          PendingStatusRowOverlay) — this cell stays clean there. Spreadsheet
          mode has no room for a full-row overlay, so the badge is its only
          approval affordance. */}
      {pending && isSpreadsheetCell ? <PendingStatusBadge pending={pending} /> : null}
    </div>
  );
}
