"use client";

import type { ReactNode } from "react";

import { Label } from "@/shared/ui/components/label";
import { Switch } from "@/shared/ui/components/switch";

import { useTableViewFlag, type TableViewFlag } from "./use-table-view-flag";

export interface TableViewToggleProps {
  /** Stable, board-wide key the toggle state is persisted under. */
  viewKey: string;
  /** Which alternate view this row switches on. */
  flag: TableViewFlag;
  label: string;
  /** Switch element id (must be unique on the page). Defaults to `<viewKey>-<flag>`. */
  id?: string;
  /**
   * Just the row, for a place that already lays rows out — the built-in mode
   * toggles (`DataGridTable settingsModeToggles`) — instead of its own block.
   */
  inline?: boolean;
  /** Views on the same key this one excludes: switching it on switches them off. */
  exclusiveWith?: readonly TableViewFlag[];
  /** Beside the label — e.g. a "Beta" `Badge` for a view still being tried out. */
  badge?: ReactNode;
}

/**
 * A "switch to another view" row pinned to the top of a board's Table Settings
 * (`DataGridTable renderSettingsExtra`). Mirrors the built-in setting rows
 * (e.g. Spreadsheet) so it reads consistently. Persisted via
 * {@link useTableViewFlag}.
 *
 * Pair it with `bodyOverride` rather than replacing the whole table: the
 * toolbar has to survive the switch, or there is no way back.
 */
export function TableViewToggle({
  viewKey,
  flag,
  label,
  id,
  inline = false,
  exclusiveWith,
  badge,
}: TableViewToggleProps) {
  const { enabled, setEnabled } = useTableViewFlag(viewKey, flag, exclusiveWith);
  const switchId = id ?? `${viewKey}-${flag}`;

  const row = (
    <div className="flex min-h-8 items-center justify-between gap-3 rounded-sm px-2 py-1 hover:bg-accent/60">
      <Label
        htmlFor={switchId}
        className="flex cursor-pointer items-center gap-1.5 text-sm leading-none font-normal text-foreground"
      >
        {label}
        {badge}
      </Label>
      <Switch
        id={switchId}
        checked={enabled}
        onCheckedChange={setEnabled}
        className="origin-right scale-[0.80]"
      />
    </div>
  );

  return inline ? row : <div className="flex flex-col gap-0.5 px-1 py-0.5">{row}</div>;
}
