"use client";

/**
 * Talking to the agent live: `POST /ai/voice/sessions?provider=` mints the call and an
 * SDK carries it — LiveKit first (`useLiveKitCall`), Vapi (`useVapiWebCall`) when the
 * LiveKit session cannot be had or its room / agent does not come up; the Vapi session
 * continues the same conversation. Only the transport differs: the bar, the orb and the
 * cards read one shape. It is the same agent as the typed chat — same tools and
 * permissions — and the backend transcribes every spoken turn into the session's
 * conversation, so the thread under the call is the record of it: it is re-read after
 * each turn (a finished line, or the agent done speaking; debounced), every few seconds
 * on LiveKit (whose transcript the backend says to poll), and when the call ends.
 *
 * A change asked for by voice waits for the person: it arrives as
 * `ai.voice.action.pending` (and, for a missed event, from `GET /ai/voice/actions/pending`
 * on the same re-read). Confirm approves it and nudges the call so the agent's next turn —
 * where it runs — happens now (Vapi; on LiveKit the backend runs it on the agent's next
 * turn by itself); Cancel rejects it. A spoken yes resolves it too, and the
 * next re-read clears the card. "Allow for this session" confirms and lets the card's
 * tools run from then on in this conversation without asking (the backend still checks
 * each call); the voice payload carries no `allow_options`, so `always` is not offered
 * here. A call that ran that way arrives as `ai.action.auto_approved` with no run.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  deepAgentApi,
  deepAgentKeys,
  useApproveDeepVoiceActionMutation,
  useRejectDeepVoiceActionMutation,
  useStartDeepVoiceSessionMutation,
  type DeepAllowScope,
  type DeepAutoApprovedAction,
  type DeepVoiceActionRead,
  type DeepVoiceProvider,
  type DeepVoiceSessionRead,
  useDeepAgentScope,
} from "@/features/deep-agent";
import { breadcrumb, reportError } from "@/shared/lib";
import { realtimeEventBus } from "@/shared/realtime/event-bus";
import { useVapiWebCall, type WebCallTranscriptLine } from "@/features/voice-assistants";
import { showApiErrorToast, showErrorToast } from "@/shared/ui";
import type { AgentState } from "@/shared/ui/components/elevenlabs/orb.lazy";
import { useLiveKitCall } from "./use-livekit-call";

/** Lets the backend save a finished line before the thread is read again. */
const THREAD_SYNC_DELAY_MS = 1200;
/** LiveKit's transcript is the backend's — read it this often while the call is up. */
const LIVEKIT_POLL_MS = 5000;

export type VoicePhase = "idle" | "starting" | "connecting" | "active";

/** What a Confirm sends into the call so the agent takes its turn (and runs the change) now. */
const CONFIRMED_NOTE = "The person tapped Confirm.";

export interface VoiceSession {
  phase: VoicePhase;
  /** The conversation the call is transcribed into, once the session is minted. */
  conversationUuid: string | null;
  agentState: AgentState;
  isMuted: boolean;
  /** The line being spoken right now (or the last one), for the caption under the orb. */
  caption: WebCallTranscriptLine | null;
  getInputVolume: () => number;
  getOutputVolume: () => number;
  /** A change the agent proposed, waiting for Confirm / Cancel. */
  pendingAction: DeepVoiceActionRead | null;
  /** Confirm or Cancel is on its way. */
  deciding: boolean;
  /** `allow` — also let the card's tools run without asking from now on. */
  approveAction: (allow?: DeepAllowScope) => void;
  /** Changes this call made without asking (allowed earlier), newest last. */
  autoApproved: DeepAutoApprovedAction[];
  rejectAction: () => void;
  start: (conversationUuid: string | null) => Promise<void>;
  stop: () => void;
  toggleMute: () => void;
}

export function useVoiceSession({
  onConversationStarted,
}: {
  /** The session made a new conversation — the host shows it as the open thread. */
  onConversationStarted: (conversationUuid: string) => void;
}): VoiceSession {
  const { scopeKey } = useDeepAgentScope();
  const queryClient = useQueryClient();
  const sessionMutation = useStartDeepVoiceSessionMutation();
  const approveMutation = useApproveDeepVoiceActionMutation();
  const rejectMutation = useRejectDeepVoiceActionMutation();
  const vapi = useVapiWebCall();
  const livekit = useLiveKitCall();
  const [provider, setProvider] = useState<DeepVoiceProvider>("livekit");
  // Both hooks always run; the call on screen is the provider's.
  const call = provider === "vapi" ? vapi : livekit;
  const { start: startVapi, stop: stopVapi, send: sendToVapi } = vapi;
  const { start: startLiveKit, stop: stopLiveKit } = livekit;
  /** Inside `start` — a provider failing there is a fallback, not the person's error. */
  const settlingRef = useRef(false);
  const [pendingAction, setPendingAction] = useState<DeepVoiceActionRead | null>(null);
  const [autoApproved, setAutoApproved] = useState<DeepAutoApprovedAction[]>([]);
  const conversationRef = useRef<string | null>(null);
  /**
   * A conversation the session created: the backend keeps it hidden — every read of
   * it 404s — until something is said, so the host opens it only after the first
   * finished line has had time to be saved. Never opened if the call ends silent.
   */
  const unrevealedRef = useRef<string | null>(null);
  const onConversationStartedRef = useRef(onConversationStarted);
  useEffect(() => {
    onConversationStartedRef.current = onConversationStarted;
  });
  /** End was pressed while the session was being minted — don't dial once it lands. */
  const abandonedRef = useRef(false);
  // Our own flag rather than the mutation's: it ends in the same render as the call
  // goes "connecting" (no flash of the composer between them), and at once on End.
  const [starting, setStarting] = useState(false);

  const syncThread = useCallback(() => {
    const conversationUuid = conversationRef.current;
    if (!conversationUuid) return;
    void queryClient.invalidateQueries({
      queryKey: deepAgentKeys.history(scopeKey, conversationUuid),
    });
    void queryClient.invalidateQueries({
      queryKey: deepAgentKeys.pending(scopeKey, conversationUuid),
    });
    void queryClient.invalidateQueries({ queryKey: deepAgentKeys.lists(scopeKey) });
  }, [scopeKey, queryClient]);

  /** The change waiting on the person — catches a missed event, clears one said yes to. */
  const syncPendingAction = useCallback(() => {
    void deepAgentApi
      .getPendingVoiceAction()
      .then((action) => setPendingAction(action?.status === "pending" ? action : null))
      // The HTTP layer already reported a failed request; the next line retries.
      .catch((error: unknown) =>
        reportError(error, { tags: { flow: "deep_agent_voice_pending_action" } }),
      );
  }, []);

  // A turn ended — a finished line (either side), or the agent done speaking (LiveKit
  // may send no lines at all) — read the thread back once the talk settles.
  const finalLines = call.transcript.filter((line) => line.isFinal).length;
  const [speechEnds, setSpeechEnds] = useState(0);
  const speakingRef = useRef(false);
  const speaking = call.isAssistantSpeaking;
  useEffect(() => {
    if (speakingRef.current && !speaking) setSpeechEnds((count) => count + 1);
    speakingRef.current = speaking;
  }, [speaking]);
  const turns = finalLines + speechEnds;
  useEffect(() => {
    if (turns === 0) return;
    const timer = setTimeout(() => {
      const unrevealed = unrevealedRef.current;
      if (unrevealed) {
        unrevealedRef.current = null;
        onConversationStartedRef.current(unrevealed);
      }
      syncThread();
      syncPendingAction();
    }, THREAD_SYNC_DELAY_MS);
    return () => clearTimeout(timer);
  }, [turns, syncThread, syncPendingAction]);

  const pollLiveKit = provider === "livekit" && call.status === "active";
  useEffect(() => {
    if (!pollLiveKit) return;
    const timer = setInterval(() => {
      syncThread();
      syncPendingAction();
    }, LIVEKIT_POLL_MS);
    return () => clearInterval(timer);
  }, [pollLiveKit, syncThread, syncPendingAction]);

  // Live: the agent proposed a change. Only while this surface has a call going.
  const callStatus = call.status;
  const inCall = callStatus === "connecting" || callStatus === "active";
  useEffect(() => {
    if (!inCall) return;
    const unbind = [
      realtimeEventBus.onAi("ai.voice.action.pending", (_qc, _cid, data) => {
        setPendingAction({ ...data, status: data.status ?? "pending" });
      }),
      // Voice ones have no run (chat ones land on their run's buffer instead).
      realtimeEventBus.onAi("ai.action.auto_approved", (_qc, _cid, data, meta) => {
        if (meta.run_uuid) return;
        const own = conversationRef.current;
        if (own && meta.conversation_uuid && meta.conversation_uuid !== own) return;
        setAutoApproved((previous) => [
          ...previous,
          { tool: data.tool, summary: data.summary, toolCallId: data.tool_call_id },
        ]);
      }),
    ];
    return () => unbind.forEach((fn) => fn());
  }, [inCall]);

  // The call is over (hung up here, by the agent, or timed out): the last lines too.
  // A failed call (no microphone, the connection dropped) is said once; the hook has
  // already reported it, and the bar goes back to the composer.
  const callError = call.error;
  useEffect(() => {
    if (callStatus !== "ended" && callStatus !== "error") return;
    syncThread();
    setPendingAction(null);
    if (callStatus === "error" && !settlingRef.current) {
      showErrorToast(callError ? `Voice call failed: ${callError}` : "Voice call failed.");
    }
    // The message belongs to the status change, not a reason to fire again on its own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callStatus, syncThread]);

  /** A session from the backend, or null (already reported by the HTTP layer). */
  const requestSession = useCallback(
    async (conversationUuid: string | null, wanted: DeepVoiceProvider) => {
      try {
        return await sessionMutation.mutateAsync({ conversationUuid, provider: wanted });
      } catch (error) {
        breadcrumb("ai.voice", "session request failed", { provider: wanted }, "warning");
        return { failed: error };
      }
    },
    [sessionMutation],
  );

  const start = useCallback(
    async (conversationUuid: string | null) => {
      if (settlingRef.current) return;
      settlingRef.current = true;
      abandonedRef.current = false;
      setAutoApproved([]);
      setStarting(true);
      const adopt = (session: DeepVoiceSessionRead) => {
        conversationRef.current = session.conversation_uuid;
        unrevealedRef.current =
          session.conversation_uuid !== conversationUuid ? session.conversation_uuid : null;
      };
      try {
        // LiveKit first.
        const live = await requestSession(conversationUuid, "livekit");
        if (abandonedRef.current) return;
        let continueIn = conversationUuid;
        if (!("failed" in live) && live.provider !== "vapi" && "url" in live) {
          adopt(live);
          setProvider("livekit");
          const up = await startLiveKit({ url: live.url, token: live.token });
          // End pressed while the SDK was still loading: the room came up after the
          // hang-up, so close it now.
          if (abandonedRef.current) {
            if (up) void stopLiveKit();
            return;
          }
          if (up) return;
          // Its conversation exists now — the Vapi call carries on in it.
          continueIn = live.conversation_uuid;
        }

        // Vapi when LiveKit could not be had or did not come up.
        breadcrumb("ai.voice", "falling back to vapi", {
          hadLiveKitSession: continueIn !== conversationUuid,
        });
        const fallback = await requestSession(continueIn, "vapi");
        if (abandonedRef.current) return;
        if ("failed" in fallback) {
          showApiErrorToast(fallback.failed, "Couldn't start the voice call — please try again.");
          return;
        }
        if (!("assistant" in fallback)) {
          showErrorToast("Couldn't start the voice call — please try again.");
          return;
        }
        adopt(fallback);
        setProvider("vapi");
        // Sets the call "connecting" synchronously; its failures land on the call's status.
        await startVapi(fallback.assistant, { token: fallback.token });
      } finally {
        settlingRef.current = false;
        setStarting(false);
      }
    },
    [requestSession, startLiveKit, startVapi, stopLiveKit],
  );

  const approveAction = useCallback(
    (allow?: DeepAllowScope) => {
      if (!pendingAction) return;
      approveMutation.mutate(
        { actionId: pendingAction.action_id, allow },
        {
          onSuccess: () => {
            setPendingAction(null);
            if (provider !== "vapi") return;
            sendToVapi({
              type: "add-message",
              message: { role: "system", content: CONFIRMED_NOTE },
              triggerResponseEnabled: true,
            });
          },
          onError: (error) => showApiErrorToast(error, "Couldn't confirm — please try again."),
        },
      );
    },
    [approveMutation, pendingAction, provider, sendToVapi],
  );

  const rejectAction = useCallback(() => {
    if (!pendingAction) return;
    rejectMutation.mutate(pendingAction.action_id, {
      onSuccess: () => setPendingAction(null),
      onError: (error) => showApiErrorToast(error, "Couldn't cancel — please try again."),
    });
  }, [pendingAction, rejectMutation]);

  const stop = useCallback(() => {
    abandonedRef.current = true;
    setStarting(false);
    void stopLiveKit();
    void stopVapi();
  }, [stopLiveKit, stopVapi]);

  const phase: VoicePhase = starting
    ? "starting"
    : call.status === "connecting"
      ? "connecting"
      : call.status === "active"
        ? "active"
        : "idle";

  const agentState: AgentState =
    phase === "starting" || phase === "connecting"
      ? "thinking"
      : phase === "active"
        ? call.isAssistantSpeaking
          ? "talking"
          : provider === "livekit" && livekit.isAssistantThinking
            ? "thinking"
            : "listening"
        : null;

  return {
    phase,
    conversationUuid: phase === "idle" ? null : conversationRef.current,
    agentState,
    isMuted: call.isMuted,
    caption: call.transcript.at(-1) ?? null,
    getInputVolume: call.getInputVolume,
    getOutputVolume: call.getOutputVolume,
    pendingAction: phase === "idle" ? null : pendingAction,
    deciding: approveMutation.isPending || rejectMutation.isPending,
    approveAction,
    rejectAction,
    autoApproved: phase === "idle" ? [] : autoApproved,
    start,
    stop,
    toggleMute: call.toggleMute,
  };
}
