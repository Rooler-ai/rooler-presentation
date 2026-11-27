"use client";

/**
 * A voice call with the agent over LiveKit (`POST /ai/voice/sessions?provider=livekit`):
 * the backend has already dispatched the agent into the room, so the browser only
 * joins it, publishes the microphone and plays what the agent says. Same shape as
 * `useVapiWebCall` — the voice bar does not know which SDK carries the call.
 *
 * - The call counts as up once the agent is in the room; one that has not shown up
 *   within `AGENT_JOIN_TIMEOUT_MS` fails, and `start` resolves `false` so the caller
 *   can fall back to Vapi.
 * - What the agent is doing comes from its `lk.agent.state` attribute.
 * - Captions come from the `lk.transcription` text streams when the agent publishes
 *   them; the thread itself is the backend's transcript (polled by the caller).
 * - Levels for the orb: an analyser on the microphone and one on the agent's audio.
 *
 * livekit-client is imported on the first `start`, never at page load.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  LocalAudioTrack,
  Participant,
  RemoteAudioTrack,
  RemoteTrack,
  Room,
  TextStreamReader,
} from "livekit-client";
import type { WebCallStatus, WebCallTranscriptLine } from "@/features/voice-assistants";
import { getErrorMessage } from "@/shared/lib/errors";
import { breadcrumb, reportError } from "@/shared/lib";

/** How long the dispatched agent may take to join before the call counts as failed. */
const AGENT_JOIN_TIMEOUT_MS = 20_000;
const TRANSCRIPTION_TOPIC = "lk.transcription";
const TAGS = { provider: "livekit" } as const;

type AgentState = "idle" | "initializing" | "listening" | "thinking" | "speaking";

export interface LiveKitCallSession {
  url: string;
  token: string;
}

export interface LiveKitCall {
  status: WebCallStatus;
  error: string | null;
  transcript: WebCallTranscriptLine[];
  isAssistantSpeaking: boolean;
  /** The agent is working out its answer (between your turn and its speech). */
  isAssistantThinking: boolean;
  isMuted: boolean;
  getInputVolume: () => number;
  getOutputVolume: () => number;
  /** Resolves `true` once the agent is in the room, `false` if the call could not come up. */
  start: (session: LiveKitCallSession) => Promise<boolean>;
  stop: () => Promise<void>;
  toggleMute: () => void;
}

export function useLiveKitCall(): LiveKitCall {
  const roomRef = useRef<Room | null>(null);
  const inputLevelRef = useRef<(() => number) | null>(null);
  const outputLevelRef = useRef<(() => number) | null>(null);
  const cleanupsRef = useRef<Array<() => void>>([]);
  const lineIdRef = useRef(0);
  /** Segment id → transcript line id: a segment's later chunks extend its own line. */
  const segmentsRef = useRef(new Map<string, number>());

  const [status, setStatus] = useState<WebCallStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<WebCallTranscriptLine[]>([]);
  const [agentState, setAgentState] = useState<AgentState | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  const teardown = useCallback(() => {
    cleanupsRef.current.forEach((cleanup) => cleanup());
    cleanupsRef.current = [];
    inputLevelRef.current = null;
    outputLevelRef.current = null;
    segmentsRef.current.clear();
    setAgentState(null);
  }, []);

  const upsertLine = useCallback(
    (segmentId: string, role: WebCallTranscriptLine["role"], text: string, isFinal: boolean) => {
      setTranscript((previous) => {
        const known = segmentsRef.current.get(segmentId);
        if (known !== undefined) {
          return previous.map((line) => (line.id === known ? { ...line, text, isFinal } : line));
        }
        lineIdRef.current += 1;
        segmentsRef.current.set(segmentId, lineIdRef.current);
        return [...previous, { id: lineIdRef.current, role, text, isFinal }];
      });
    },
    [],
  );

  const start = useCallback(
    async ({ url, token }: LiveKitCallSession): Promise<boolean> => {
      // "connecting" at once, before any await — the bar must not flash back to the composer.
      setError(null);
      setTranscript([]);
      setIsMuted(false);
      setStatus("connecting");
      const previous = roomRef.current;
      roomRef.current = null;
      await previous?.disconnect();
      teardown();

      let room: Room | null = null;
      try {
        const lk = await import("livekit-client");
        room = new lk.Room();
        roomRef.current = room;
        const current = room;

        const watchAgent = (participant: Participant) => {
          const read = () => {
            const state = participant.attributes["lk.agent.state"] as AgentState | undefined;
            if (state) setAgentState(state);
          };
          read();
          participant.on(lk.ParticipantEvent.AttributesChanged, read);
          cleanupsRef.current.push(() =>
            participant.off(lk.ParticipantEvent.AttributesChanged, read),
          );
        };

        // The agent joining is what makes the call "up".
        let agentJoined: () => void = () => undefined;
        const agentPresent = new Promise<void>((resolve) => {
          agentJoined = resolve;
        });
        const onParticipant = (participant: Participant) => {
          if (!participant.isAgent) return;
          watchAgent(participant);
          agentJoined();
        };
        current.on(lk.RoomEvent.ParticipantConnected, onParticipant);

        current.on(lk.RoomEvent.TrackSubscribed, (track: RemoteTrack, _pub, participant) => {
          if (track.kind !== lk.Track.Kind.Audio) return;
          const element = track.attach();
          element.style.display = "none";
          document.body.appendChild(element);
          cleanupsRef.current.push(() => {
            track.detach().forEach((el) => el.remove());
          });
          if (participant.isAgent) {
            const analyser = lk.createAudioAnalyser(track as RemoteAudioTrack);
            outputLevelRef.current = analyser.calculateVolume;
            cleanupsRef.current.push(() => void analyser.cleanup());
          }
        });

        // The room closed from the far side (agent left, session expired, network). A room
        // closed here (`stop`, a failed start) is no longer `roomRef`'s and says nothing.
        current.on(lk.RoomEvent.Disconnected, () => {
          if (roomRef.current !== current) return;
          roomRef.current = null;
          setStatus("ended");
          teardown();
        });

        current.registerTextStreamHandler(
          TRANSCRIPTION_TOPIC,
          (reader: TextStreamReader, { identity }) => {
            const attributes = reader.info.attributes ?? {};
            const segmentId = attributes["lk.segment_id"] ?? reader.info.id;
            const isFinal = attributes["lk.transcription_final"] === "true";
            const role = identity === current.localParticipant.identity ? "user" : "assistant";
            void (async () => {
              let text = "";
              for await (const chunk of reader) {
                text += chunk;
                upsertLine(segmentId, role, text, false);
              }
              upsertLine(segmentId, role, text, isFinal);
            })().catch((e: unknown) =>
              reportError(e, { tags: { ...TAGS, flow: "livekit_transcription" } }),
            );
          },
        );

        await current.connect(url, token);
        await current.localParticipant.setMicrophoneEnabled(true);
        const mic = current.localParticipant.getTrackPublication(lk.Track.Source.Microphone);
        if (mic?.track) {
          const analyser = lk.createAudioAnalyser(mic.track as LocalAudioTrack);
          inputLevelRef.current = analyser.calculateVolume;
          cleanupsRef.current.push(() => void analyser.cleanup());
        }
        // Inside the click that started the call — the browser lets audio play.
        await current.startAudio();

        current.remoteParticipants.forEach(onParticipant);
        let timer: ReturnType<typeof setTimeout> | undefined;
        const joined = await Promise.race([
          agentPresent.then(() => true),
          new Promise<boolean>((resolve) => {
            timer = setTimeout(() => resolve(false), AGENT_JOIN_TIMEOUT_MS);
          }),
        ]);
        clearTimeout(timer);
        if (roomRef.current !== current) return false; // hung up meanwhile
        if (!joined) throw new Error("The assistant did not join the call");
        breadcrumb("ai.voice", "livekit agent joined", { room: current.name });
        setStatus("active");
        return true;
      } catch (e) {
        // Hung up while connecting: the aborted connect is not a failure.
        if (room && roomRef.current !== room) {
          teardown();
          return false;
        }
        // Local failure (SDK import, microphone, connection, no agent) — nothing below reports it.
        reportError(e, { tags: { ...TAGS, flow: "livekit_call_start" } });
        setError(getErrorMessage(e) || "Could not start the call");
        setStatus("error");
        if (room && roomRef.current === room) {
          roomRef.current = null;
          await room.disconnect();
        }
        teardown();
        return false;
      }
    },
    [teardown, upsertLine],
  );

  const stop = useCallback(async () => {
    const room = roomRef.current;
    roomRef.current = null;
    try {
      await room?.disconnect();
    } catch (e) {
      reportError(e, { tags: { ...TAGS, flow: "livekit_call_stop" } });
    }
    teardown();
    setStatus((previous) => (previous === "idle" ? previous : "ended"));
  }, [teardown]);

  const toggleMute = useCallback(() => {
    const room = roomRef.current;
    if (!room) return;
    const next = !isMuted;
    setIsMuted(next);
    room.localParticipant
      .setMicrophoneEnabled(!next)
      .catch((e: unknown) => reportError(e, { tags: { ...TAGS, flow: "livekit_toggle_mute" } }));
  }, [isMuted]);

  // Unmount hangs up.
  useEffect(
    () => () => {
      const room = roomRef.current;
      roomRef.current = null;
      void room?.disconnect();
      cleanupsRef.current.forEach((cleanup) => cleanup());
    },
    [],
  );

  return {
    status,
    error,
    transcript,
    isAssistantSpeaking: agentState === "speaking",
    isAssistantThinking: agentState === "thinking",
    isMuted,
    getInputVolume: useCallback(() => inputLevelRef.current?.() ?? 0, []),
    getOutputVolume: useCallback(() => outputLevelRef.current?.() ?? 0, []),
    start,
    stop,
    toggleMute,
  };
}
