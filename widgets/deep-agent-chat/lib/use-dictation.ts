"use client";

/**
 * Dictation for the composer's mic: speech becomes text in the input, nothing is
 * sent — the person reads it and presses Send. The browser's own speech recognition
 * (Chrome, Edge, Safari); where there is none (Firefox) `supported` is false and the
 * mic is not shown. The live voice call with the agent is the waveform, not this.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { breadcrumb, reportMessage } from "@/shared/lib";
import { showErrorToast } from "@/shared/ui";

/** The slice of the Web Speech API used here — lib.dom has its events, not the class. */
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognitionConstructor = new () => Recognition;

function recognitionClass(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Outcomes of an ordinary session, not failures: silence, or the person stopping it. */
const QUIET_ERRORS = new Set(["no-speech", "aborted"]);
const BLOCKED_ERRORS = new Set(["not-allowed", "service-not-allowed"]);

export function useDictation({
  value,
  onChange,
}: {
  /** The input's text when dictation starts — speech is added after it. */
  value: string;
  onChange: (text: string) => void;
}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<Recognition | null>(null);
  // Read when a session starts and on every result; never a reason to restart one.
  const latest = useRef({ value, onChange });
  useEffect(() => {
    latest.current = { value, onChange };
  });

  // After mount: the server render and the first client render agree (no mic).
  useEffect(() => setSupported(recognitionClass() !== null), []);

  const stop = useCallback(() => recognitionRef.current?.stop(), []);

  const start = useCallback(() => {
    const Recognition = recognitionClass();
    if (!Recognition || recognitionRef.current) return;
    const recognition = new Recognition();
    recognition.lang = navigator.language || "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;

    const before = latest.current.value.trimEnd();
    const prefix = before ? `${before} ` : "";
    recognition.onresult = (event) => {
      let spoken = "";
      for (let i = 0; i < event.results.length; i += 1) {
        spoken += event.results[i]?.[0]?.transcript ?? "";
      }
      latest.current.onChange(prefix + spoken.trimStart());
    };
    recognition.onerror = (event) => {
      if (QUIET_ERRORS.has(event.error)) return;
      if (BLOCKED_ERRORS.has(event.error)) {
        breadcrumb("ai.dictation", "microphone blocked", { error: event.error }, "warning");
        showErrorToast("Microphone access is blocked — allow it in the browser to dictate.");
        return;
      }
      reportMessage(`Dictation failed: ${event.error}`, {
        tags: { flow: "ai_chat_dictation" },
        fingerprint: ["ai-chat-dictation", event.error],
      });
      showErrorToast("Dictation stopped — please try again.");
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setListening(false);
    };

    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  }, []);

  // Leaving the screen ends it — the browser would otherwise keep the mic open.
  useEffect(() => () => recognitionRef.current?.abort(), []);

  return { supported, listening, start, stop };
}
