"use client";

import { useEffect, useState } from "react";

import { EntitySelect } from "../entity-select";
import { SegmentedControl, type SegmentedControlOption } from "../segmented-control";

/** Who manages a driver or works a load: one person or one org team. */
export type ManagerKind = "dispatcher" | "team";

/**
 * The two backend slots behind one control. At most one is set — the API
 * clears the other on write (`/drivers`) or rejects both (`/loads`), so the
 * control never emits a value with both filled.
 */
export interface ManagerValue {
  dispatcherUuid: string | null;
  teamUuid: string | null;
}

export const EMPTY_MANAGER: ManagerValue = { dispatcherUuid: null, teamUuid: null };

/** Which tab a stored value belongs to; an empty value opens on "People". */
export const managerKindOf = (value: ManagerValue): ManagerKind =>
  value.teamUuid ? "team" : "dispatcher";

const KIND_TABS: readonly SegmentedControlOption<ManagerKind>[] = [
  { value: "dispatcher", label: "People" },
  { value: "team", label: "Teams" },
];

export interface ManagerSelectProps {
  value: ManagerValue;
  onChange: (next: ManagerValue) => void;
  disabled?: boolean;
  /** Classes for the picker trigger (the float-label field canon passes its own). */
  className?: string;
  triggerId?: string;
  allowNone?: boolean;
  placeholder?: string;
  /**
   * The row's company (`[row.company.uuid]`): People lists dispatchers who
   * reach it and Teams the teams covering it — a manager outside the row's
   * company is a 400. Absent / `null` = the page's selection.
   */
  companyUuids?: readonly string[] | null;
}

/**
 * "Dispatcher or team" — one dropdown with a People / Teams tab strip under
 * its search box (backend explainer #174, §3–4). Each tab lists its own
 * source through the shared `EntitySelect`; picking on either tab fills that
 * slot and blanks the other, so the emitted value always names one slot only.
 * Switching tabs does not touch the current selection — only a pick does.
 */
export function ManagerSelect({
  value,
  onChange,
  disabled,
  className,
  triggerId,
  allowNone = true,
  placeholder,
  companyUuids = null,
}: ManagerSelectProps) {
  const [kind, setKind] = useState<ManagerKind>(() => managerKindOf(value));

  /* A value that arrives after mount (edit mode hydrating from the server)
     opens the matching tab; an empty value leaves the user's own tab alone. */
  useEffect(() => {
    if (value.teamUuid) setKind("team");
    else if (value.dispatcherUuid) setKind("dispatcher");
  }, [value.teamUuid, value.dispatcherUuid]);

  const selected = kind === "team" ? value.teamUuid : value.dispatcherUuid;
  /* "None" is offered only where it is truthful: on the tab that holds the
     selection, or when nothing is selected at all. On the other tab the list
     would otherwise show "None" ticked while a manager is in fact set. */
  const hasAny = Boolean(value.dispatcherUuid || value.teamUuid);
  const offerNone = allowNone && (selected !== null || !hasAny);

  return (
    <EntitySelect
      // No `key` on purpose: remounting would close the open popover on a tab
      // switch. The source swap alone re-keys the list query.
      entityType={kind}
      value={selected}
      onChange={(uuid) =>
        onChange(
          kind === "team"
            ? { dispatcherUuid: null, teamUuid: uuid }
            : { dispatcherUuid: uuid, teamUuid: null },
        )
      }
      disabled={disabled}
      allowNone={offerNone}
      placeholder={placeholder}
      triggerId={triggerId}
      className={className}
      params={companyUuids?.length ? { companyUuids } : undefined}
      listHeader={
        <div className="border-b border-line px-2 py-1.5">
          <SegmentedControl
            size="xs"
            value={kind}
            onValueChange={setKind}
            options={KIND_TABS}
            ariaLabel="List people or teams"
            className="w-full [&>button]:flex-1"
          />
        </div>
      }
    />
  );
}
