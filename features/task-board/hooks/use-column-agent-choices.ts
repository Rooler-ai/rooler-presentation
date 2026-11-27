"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { taskBoardApi } from "../api/task-board";
import { taskBoardKeys } from "../api/query-keys";

/** Agents and areas change rarely — no need to refetch while the dialog is open. */
const CHOICES_STALE_MS = 5 * 60_000;

/**
 * What a column's agent can be and use: the custom agents the caller sees
 * (`GET /ai/agents`, name order) and the Rooler tool areas
 * (`GET /ai/agents/options` → `areas`). Two reads so one failing leaves the
 * other's choices on screen; read only while `enabled` (the dialog is open).
 */
export function useColumnAgentChoices(enabled: boolean) {
  const scopeKey = useScopeKey();

  const agents = useQuery({
    queryKey: taskBoardKeys.agents(scopeKey),
    queryFn: () => taskBoardApi.listAgents(),
    select: (page) => [...(page.items ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    enabled: enabled && Boolean(scopeKey),
    staleTime: CHOICES_STALE_MS,
  });

  const options = useQuery({
    queryKey: taskBoardKeys.agentOptions(scopeKey),
    queryFn: () => taskBoardApi.agentOptions(),
    select: (data) => data.areas,
    enabled: enabled && Boolean(scopeKey),
    staleTime: CHOICES_STALE_MS,
  });

  return {
    agents: agents.data ?? [],
    areas: options.data ?? [],
    isAgentsLoading: agents.isPending && enabled,
    isAreasLoading: options.isPending && enabled,
    isAgentsError: agents.isError,
    isAreasError: options.isError,
  };
}
