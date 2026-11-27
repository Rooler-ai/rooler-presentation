"use client";

import { useCallback, useMemo } from "react";
import { useShallow } from "zustand/react/shallow";

import { useGrossBoardStore } from "@/entities/gross-board";
import { QueryQuickFilter, type FilterRule } from "@/shared/ui/query-filters";

import {
  GROSS_BOARD_FILTER_CONFIG,
  GROSS_BOARD_QUICK_FILTER_FIELDS,
  grossBoardRules,
  grossBoardSelection,
  sameUuids,
} from "../model/gross-board-filter";

export interface GrossBoardQuickFiltersProps {
  selectedDriverUuids: string[];
  onSelectedDriverUuidsChange: (uuids: string[]) => void;
}

/**
 * The gross board's toolbar quick filters — the same `QueryQuickFilter` every
 * list page uses: "Dispatcher" (a linked pair, People / Teams tabs inside) and
 * "Driver". Dispatcher and team selection live in the gross-board store, which
 * persists them and refetches the board; driver selection belongs to the
 * calendar, which feeds it into the fetch. This component only translates
 * between those and the rule shape the shared filters edit.
 */
export function GrossBoardQuickFilters({
  selectedDriverUuids,
  onSelectedDriverUuidsChange,
}: GrossBoardQuickFiltersProps) {
  const {
    selectedDispatcherUuids,
    selectedTeamUuids,
    setSelectedDispatcherUuids,
    setSelectedTeamUuids,
  } = useGrossBoardStore(
    useShallow((s) => ({
      selectedDispatcherUuids: s.selectedDispatcherUuids,
      selectedTeamUuids: s.selectedTeamUuids,
      setSelectedDispatcherUuids: s.setSelectedDispatcherUuids,
      setSelectedTeamUuids: s.setSelectedTeamUuids,
    })),
  );

  const rules = useMemo(
    () =>
      grossBoardRules({
        dispatcherUuids: selectedDispatcherUuids,
        teamUuids: selectedTeamUuids,
        driverUuids: selectedDriverUuids,
      }),
    [selectedDispatcherUuids, selectedTeamUuids, selectedDriverUuids],
  );

  // Each store setter refetches the board, so only the halves that actually
  // changed are written.
  const handleChange = useCallback(
    (next: FilterRule[]) => {
      const selection = grossBoardSelection(next);
      if (!sameUuids(selection.dispatcherUuids, selectedDispatcherUuids)) {
        setSelectedDispatcherUuids(selection.dispatcherUuids);
      }
      if (!sameUuids(selection.teamUuids, selectedTeamUuids)) {
        setSelectedTeamUuids(selection.teamUuids);
      }
      if (!sameUuids(selection.driverUuids, selectedDriverUuids)) {
        onSelectedDriverUuidsChange(selection.driverUuids);
      }
    },
    [
      selectedDispatcherUuids,
      selectedTeamUuids,
      selectedDriverUuids,
      setSelectedDispatcherUuids,
      setSelectedTeamUuids,
      onSelectedDriverUuidsChange,
    ],
  );

  return (
    <div className="flex items-center gap-2">
      {GROSS_BOARD_QUICK_FILTER_FIELDS.map((field) => (
        <QueryQuickFilter
          key={field}
          config={GROSS_BOARD_FILTER_CONFIG}
          field={field}
          rules={rules}
          onChange={handleChange}
          // `GET /gross-boards` ORs `dispatcher_uuid[]` and `team_uuid[]`.
          linkedMode="union"
        />
      ))}
    </div>
  );
}
