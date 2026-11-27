"use client";

/**
 * Brings a conversation's live state back after a reload (or on opening it while
 * the agent is still at work elsewhere). The socket only carries what happens next,
 * so on open this asks the server which runs are still going (`GET .../runs`) and
 * which approvals wait on the user (`GET .../pending`), and rebuilds them: the
 * status line of a reply in progress, the approval card of a paused one.
 *
 * While any run is active it looks again every 10s: a restored run that the server
 * no longer lists finished without its closing event reaching us (it can end
 * between the list and the socket joining), so its placeholder is dropped and the
 * history re-read — the reply is there.
 */
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { reportError } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { deepAgentApi } from "../api/deep-agent";
import { deepAgentKeys } from "../api/query-keys";
import { useDeepAgentScope } from "../model/deep-agent-scope";
import { useDeepConversationRuns } from "./deep-agent-runs-provider";

const RECHECK_MS = 10_000;

export function useRestoreConversationRuns(conversationUuid: string | null) {
  const { scopeKey, requestOptions } = useDeepAgentScope();
  const canUse = useCan(PERMISSIONS.AI_CHAT);
  const queryClient = useQueryClient();
  const { restoreRuns, dropRestoredRuns } = useDeepConversationRuns(conversationUuid);

  useEffect(() => {
    if (!conversationUuid || !canUse || !scopeKey) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let previouslyActive = new Set<string>();

    const check = async (first: boolean) => {
      try {
        const [runs, pendings] = await Promise.all([
          deepAgentApi.listActiveRuns(conversationUuid, requestOptions),
          first ? deepAgentApi.getPendings(conversationUuid, requestOptions) : Promise.resolve([]),
        ]);
        if (cancelled) return;
        const active = new Set(runs.map((run) => run.uuid));
        if (first) {
          restoreRuns(
            conversationUuid,
            runs,
            pendings.filter((pending) => pending.status === "pending"),
          );
        }
        dropRestoredRuns(conversationUuid, active);
        if ([...previouslyActive].some((uuid) => !active.has(uuid))) {
          void queryClient.invalidateQueries({
            queryKey: deepAgentKeys.history(scopeKey, conversationUuid),
          });
        }
        previouslyActive = active;
        if (active.size > 0) timer = setTimeout(() => void check(false), RECHECK_MS);
      } catch (error) {
        // The HTTP layer already reported a failed request; this only stops the rechecks.
        reportError(error, { tags: { flow: "deep_agent_restore_runs" } });
      }
    };

    void check(true);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [
    conversationUuid,
    canUse,
    scopeKey,
    requestOptions,
    restoreRuns,
    dropRestoredRuns,
    queryClient,
  ]);
}
