"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { DEPARTMENTS_FEATURE_ROOT } from "@/entities/department";
import { teamEntityKeys } from "@/entities/team";
import { useScopeKey } from "@/shared/tenancy";

import { teamsApi } from "../api/requests";
import { teamKeys } from "../api/query-keys";
import type { TeamCreate, TeamRead, TeamUpdate } from "../model/types";

/**
 * Every write refreshes both the feature's own reads (list, detail, drained
 * roster) and the entity-level members index that draws the avatar groups on
 * drivers, loads and the live board — a roster change must show up there too.
 * The departments' reads go as well: their `team_count` / `teams` count the
 * teams covering each selection, so every selection's copy is stale.
 */
function useInvalidateTeams() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return (detail?: TeamRead) => {
    if (detail) queryClient.setQueryData(teamKeys.detail(scopeKey, detail.uuid), detail);
    void queryClient.invalidateQueries({ queryKey: teamKeys.all(scopeKey) });
    void queryClient.invalidateQueries({ queryKey: teamEntityKeys.all(scopeKey) });
    void queryClient.invalidateQueries({ queryKey: DEPARTMENTS_FEATURE_ROOT });
  };
}

export function useCreateTeamMutation() {
  const invalidate = useInvalidateTeams();
  return useMutation({
    mutationFn: (data: TeamCreate) => teamsApi.create(data),
    onSuccess: (created) => invalidate(created),
  });
}

export function useUpdateTeamMutation() {
  const invalidate = useInvalidateTeams();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: TeamUpdate }) => teamsApi.update(uuid, data),
    onSuccess: (updated) => invalidate(updated),
  });
}

export function useDeleteTeamMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const invalidate = useInvalidateTeams();
  return useMutation({
    mutationFn: (uuid: string) => teamsApi.remove(uuid),
    onSuccess: (_res, uuid) => {
      queryClient.removeQueries({ queryKey: teamKeys.detail(scopeKey, uuid) });
      invalidate();
    },
  });
}

/**
 * Applies a roster diff: one idempotent add call, then one removal per member
 * (the API removes members singly). Returns the team as the last call left it.
 */
export function useSyncTeamMembersMutation() {
  const invalidate = useInvalidateTeams();
  return useMutation({
    mutationFn: async ({
      uuid,
      add,
      remove,
    }: {
      uuid: string;
      add: readonly string[];
      remove: readonly string[];
    }) => {
      let team: TeamRead | null = null;
      if (add.length > 0) team = await teamsApi.addMembers(uuid, { user_uuids: [...add] });
      for (const userUuid of remove) team = await teamsApi.removeMember(uuid, userUuid);
      return team;
    },
    onSuccess: (team) => invalidate(team ?? undefined),
  });
}
