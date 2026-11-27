"use client";

/**
 * One realtime subscription per tab for the deep agent, shared by every place
 * the chat is shown (the side panel and the full page).
 *
 * `useDeepAgentRealtime` has to subscribe before a conversation exists — the
 * first reply of a brand-new thread streams in before its uuid is known (see
 * that hook's docstring). Two surfaces each calling it would mean two
 * subscriptions and two copies of every stream; mounting it once here and
 * letting each surface read the runs of ITS conversation keeps one source.
 */
import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { DeepAgentRunBuffer } from "../model/types";
import {
  useDeepAgentRealtime,
  type RestorablePending,
  type RestorableRun,
} from "./use-deep-agent-realtime";

interface DeepAgentRunsValue {
  runBuffers: DeepAgentRunBuffer[];
  activeRunBuffers: DeepAgentRunBuffer[];
  expectRun: (
    runUuid: string,
    conversationUuid: string,
    options?: { refetchOnComplete?: boolean },
  ) => void;
  restoreRuns: (
    conversationUuid: string,
    runs: RestorableRun[],
    pendings: RestorablePending[],
  ) => void;
  dropRestoredRuns: (conversationUuid: string, stillActive: ReadonlySet<string>) => void;
}

const DeepAgentRunsContext = createContext<DeepAgentRunsValue | null>(null);

export function DeepAgentRunsProvider({
  /** Off for a member without `ai:chat`: nothing is listened to, nothing accumulates. */
  enabled = true,
  children,
}: {
  enabled?: boolean;
  children: ReactNode;
}) {
  const { runBuffers, activeRunBuffers, expectRun, restoreRuns, dropRestoredRuns } =
    useDeepAgentRealtime({ enabled });
  const value = useMemo(
    () => ({ runBuffers, activeRunBuffers, expectRun, restoreRuns, dropRestoredRuns }),
    [runBuffers, activeRunBuffers, expectRun, restoreRuns, dropRestoredRuns],
  );
  return <DeepAgentRunsContext.Provider value={value}>{children}</DeepAgentRunsContext.Provider>;
}

/**
 * The streaming runs of one conversation. `null` (a thread not started yet)
 * has none — a new thread's runs appear once its uuid is set by the caller.
 */
export function useDeepConversationRuns(conversationUuid: string | null) {
  const context = useContext(DeepAgentRunsContext);
  if (!context) {
    throw new Error("useDeepConversationRuns must be used within a DeepAgentRunsProvider.");
  }
  const { runBuffers, activeRunBuffers, expectRun, restoreRuns, dropRestoredRuns } = context;
  const own = useMemo(
    () => runBuffers.filter((buffer) => buffer.conversationUuid === conversationUuid),
    [runBuffers, conversationUuid],
  );
  const ownActive = useMemo(
    () => activeRunBuffers.filter((buffer) => buffer.conversationUuid === conversationUuid),
    [activeRunBuffers, conversationUuid],
  );
  return { runBuffers: own, activeRunBuffers: ownActive, expectRun, restoreRuns, dropRestoredRuns };
}
