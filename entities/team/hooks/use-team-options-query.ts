"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { teamEntityApi } from "../api/requests";
import { teamEntityKeys } from "../api/query-keys";
import { teamCoversAnyCompany } from "../lib/team-covers-company";

export interface TeamOption {
  uuid: string;
  name: string;
  department: { uuid: string; name: string };
}

/** Teams clamp at 200 per page server-side; org structures are far smaller. */
const OPTIONS_LIMIT = 200;

export interface TeamOptionsQueryArgs {
  /** Defer the read (a popover that has not opened yet). */
  enabled?: boolean;
  /**
   * Offer only teams covering at least one of these companies — the row's
   * company (`[row.company.uuid]`) or the selected ones — since a driver or a
   * load cannot be managed by a team that does not cover its company. Absent
   * / `null` = every team (department pages, the org chart). Filtered on the
   * one cached page, so the key and the request stay the same.
   */
  companyUuids?: readonly string[] | null;
}

/**
 * Flat list of ACTIVE teams for chips and pickers — one page, cached a minute.
 * `enabled` lets a popover defer the read until it opens.
 */
export function useTeamOptionsQuery({
  enabled = true,
  companyUuids = null,
}: TeamOptionsQueryArgs = {}) {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: teamEntityKeys.options(scopeKey),
    queryFn: () => teamEntityApi.list({ page: 1, limit: OPTIONS_LIMIT }),
    enabled: Boolean(scopeKey) && enabled,
    staleTime: 60_000,
  });

  const options: TeamOption[] = useMemo(
    () =>
      (query.data?.items ?? [])
        .filter((team) => team.is_active && teamCoversAnyCompany(team, companyUuids))
        .map((team) => ({ uuid: team.uuid, name: team.name, department: team.department })),
    [query.data?.items, companyUuids],
  );

  return { ...query, options };
}
