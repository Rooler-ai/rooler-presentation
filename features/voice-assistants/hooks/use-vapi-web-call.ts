"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type Vapi from "@vapi-ai/web";

import { env } from "@/shared/config/env";
import { getErrorMessage } from "@/shared/lib/errors";
import { rateLimited, reportError, reportMessage } from "@/shared/lib";

/** Sentry tag every Vapi report carries (guide §2.8 / F070). */
const VAPI_TAGS = { provider: "vapi" } as const;

/**
 * SDK `error` payloads are loose objects (`{ error, errorMsg, type, … }`), never an
 * `Error` — a message event with a stable fingerprint groups them; the payload's
 * keys go along, its values (may hold call/session ids) do not.
 */
function reportVapiSdkError(payload: unknown): void {
  // A dying WebRTC session emits in bursts — more than 3/min is the same incident.
  if (rateLimited("vapi:error", 3)) return;
  const record =
    payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
  reportMessage(`Vapi error: ${getErrorMessage(payload) || "unknown"}`, {
    tags: { ...VAPI_TAGS, flow: "vapi_web_call" },
    fingerprint: ["vapi-error", typeof record?.type === "string" ? record.type : "unknown"],
    extra: { payloadKeys: record ? Object.keys(record) : [], payloadType: typeof payload },
  });
}

/**
 * Noise cancellation and the local audio-level observer are set up after the
 * call is already running, and the SDK marks both as non-critical ("Don't
 * throw here, this is non-critical" at its own emit sites) — the call carries
 * on without them. They fail most often because a drawer was closed while
 * Daily was still loading their worklet, which aborts the load.
 *
 * They arrive as ordinary `error` events, so without this the routine act of
 * closing the test-call drawer would mark the call failed and file a report,
 * burying real Vapi failures among them.
 */
const NON_FATAL_ERROR_TYPES = new Set([
  "audio-processing-setup-error",
  "audio-processor-recovery-error",
]);

const isNonFatalSdkError = (payload: unknown): boolean => {
  if (!payload || typeof payload !== "object") return false;
  const { type } = payload as { type?: unknown };
  return typeof type === "string" && NON_FATAL_ERROR_TYPES.has(type);
};

export type WebCallStatus = "idle" | "connecting" | "active" | "ended" | "error";

export interface WebCallTranscriptLine {
  id: number;
  role: "assistant" | "user";
  text: string;
  /** Partial lines are replaced in place until the final one lands. */
  isFinal: boolean;
}

export interface VapiWebCall {
  /** `false` when no public key is configured — callers hide the entry point. */
  isAvailable: boolean;
  status: WebCallStatus;
  error: string | null;
  transcript: WebCallTranscriptLine[];
  isAssistantSpeaking: boolean;
  isMuted: boolean;
  /** 0–1, the assistant's output level. */
  volume: number;
  /**
   * The same two levels read without a render — for something drawn every frame
   * (the AI chat's orb): the microphone's and the assistant's, 0–1.
   */
  getInputVolume: () => number;
  getOutputVolume: () => number;
  /**
   * `token` — a short-lived client token minted for this one call (the AI chat's
   * `POST /ai/voice/vapi-sessions`); without it the configured public key is used.
   */
  start: (assistant: Record<string, unknown>, options?: { token?: string }) => Promise<void>;
  stop: () => Promise<void>;
  toggleMute: () => void;
  /** A message into the running call (e.g. a system note that makes the agent take its turn). */
  send: (message: Parameters<Vapi["send"]>[0]) => void;
}

/**
 * A browser (WebRTC) call to an inline Vapi assistant — the dashboard's
 * "Talk to assistant", and the AI chat's voice mode (with a per-call token).
 * The SDK pulls in daily-js, so it is imported on first `start`, never at page
 * load. One call per hook at a time; unmount hangs up.
 */
export function useVapiWebCall(): VapiWebCall {
  const publicKey = env.vapiPublicKey;
  const vapiRef = useRef<Vapi | null>(null);
  /** The key `vapiRef`'s client was built with — a call with another token needs a new client. */
  const clientKeyRef = useRef<string | null>(null);
  const inputVolumeRef = useRef(0);
  const outputVolumeRef = useRef(0);
  const lineIdRef = useRef(0);
  /**
   * start/stop run strictly one after another. daily-js loads an audio
   * worklet during `start`; a `stop` landing mid-load aborts it ("Unable to
   * load a worklet's module") and the next `start` inherits a broken client.
   */
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const enqueue = useCallback((op: () => Promise<void>) => {
    const next = queueRef.current.then(op, op);
    // The rejection is delivered to the caller through `next`; the queue itself
    // must keep accepting operations, so its own chain swallows it on purpose.
    queueRef.current = next.catch(() => undefined);
    return next;
  }, []);

  const [status, setStatus] = useState<WebCallStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<WebCallTranscriptLine[]>([]);
  const [isAssistantSpeaking, setIsAssistantSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0);

  const getClient = useCallback(async (key: string) => {
    const previous = vapiRef.current;
    if (previous && clientKeyRef.current === key) return previous;
    if (previous) {
      // A session token is good for one call: the next call gets a client of its own.
      // Listeners off first: the old call's late `call-end` must not end the new one.
      vapiRef.current = null;
      previous.removeAllListeners();
      await previous.stop();
    }
    const { default: VapiClient } = await import("@vapi-ai/web");
    const client = new VapiClient(key);

    client.on("call-start", () => setStatus("active"));
    client.on("call-end", () => {
      setStatus((prev) => (prev === "error" ? prev : "ended"));
      setIsAssistantSpeaking(false);
      setVolume(0);
      inputVolumeRef.current = 0;
      outputVolumeRef.current = 0;
    });
    client.on("speech-start", () => setIsAssistantSpeaking(true));
    client.on("speech-end", () => setIsAssistantSpeaking(false));
    client.on("volume-level", (level: number) => {
      outputVolumeRef.current = level;
      setVolume(level);
    });
    client.on("local-volume-level", (level: number) => {
      inputVolumeRef.current = level;
    });
    client.on("error", (e: unknown) => {
      // Daily logs these to the console itself; repeating them as a failed call
      // would be the only lie in the chain.
      if (isNonFatalSdkError(e)) return;
      reportVapiSdkError(e);
      setError(getErrorMessage(e) || "Call failed");
      setStatus("error");
    });
    client.on("message", (message: unknown) => {
      const m = message as {
        type?: string;
        role?: "assistant" | "user";
        transcriptType?: "partial" | "final";
        transcript?: string;
      };
      if (m.type !== "transcript" || !m.role || typeof m.transcript !== "string") return;
      const isFinal = m.transcriptType === "final";
      const role = m.role;
      const text = m.transcript;
      setTranscript((prev) => {
        const last = prev[prev.length - 1];
        // A partial replaces the previous partial of the same speaker.
        if (last && !last.isFinal && last.role === role) {
          return [...prev.slice(0, -1), { ...last, text, isFinal }];
        }
        lineIdRef.current += 1;
        return [...prev, { id: lineIdRef.current, role, text, isFinal }];
      });
    });

    vapiRef.current = client;
    clientKeyRef.current = key;
    return client;
  }, []);

  const start = useCallback(
    (assistant: Record<string, unknown>, options?: { token?: string }) => {
      setError(null);
      setTranscript([]);
      setIsMuted(false);
      setStatus("connecting");
      return enqueue(async () => {
        try {
          const key = options?.token ?? publicKey;
          if (!key) throw new Error("Vapi public key is not configured");
          const client = await getClient(key);
          // The SDK's DTO is the full Vapi assistant schema; the stored config
          // already IS that shape, just untyped on our side.
          await client.start(assistant as Parameters<Vapi["start"]>[0]);
        } catch (e) {
          // Local failure (SDK import, mic permission, daily-js worklet) — nothing below reports it.
          reportError(e, { tags: { ...VAPI_TAGS, flow: "vapi_web_call_start" } });
          setError(getErrorMessage(e) || "Could not start the call");
          setStatus("error");
        }
      });
    },
    [enqueue, getClient, publicKey],
  );

  const stop = useCallback(
    () =>
      enqueue(async () => {
        try {
          await vapiRef.current?.stop();
        } catch (e) {
          // Callers `void stop()`; a rejection here would be an anonymous unhandled one (F070).
          reportError(e, { tags: { ...VAPI_TAGS, flow: "vapi_web_call_stop" } });
        }
      }),
    [enqueue],
  );

  const toggleMute = useCallback(() => {
    const client = vapiRef.current;
    if (!client) return;
    const next = !client.isMuted();
    client.setMuted(next);
    setIsMuted(next);
  }, []);

  const send = useCallback((message: Parameters<Vapi["send"]>[0]) => {
    vapiRef.current?.send(message);
  }, []);

  useEffect(() => {
    return () => {
      const client = vapiRef.current;
      vapiRef.current = null;
      if (!client) return;
      void queueRef.current
        .then(async () => {
          await client.stop();
          client.removeAllListeners();
        })
        .catch((e: unknown) =>
          reportError(e, { tags: { ...VAPI_TAGS, flow: "vapi_web_call_teardown" } }),
        );
    };
  }, []);

  return {
    isAvailable: Boolean(publicKey),
    status,
    error,
    transcript,
    isAssistantSpeaking,
    isMuted,
    volume,
    getInputVolume: useCallback(() => inputVolumeRef.current, []),
    getOutputVolume: useCallback(() => outputVolumeRef.current, []),
    start,
    stop,
    toggleMute,
    send,
  };
}
