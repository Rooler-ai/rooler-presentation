"use client";

import { useEffect, useMemo, useState } from "react";

export type UseTypewriterOptions = {
  /** Delay between reveals. */
  intervalMs?: number;
  /**
   * Ceiling for the whole run. A long briefing reveals several words per tick
   * rather than making the reader wait — the effect is meant to read as "being
   * written", not as a loading bar.
   */
  maxDurationMs?: number;
  /** Off → the text is returned whole, as if it had always been there. */
  enabled?: boolean;
  /**
   * Reveal a given text only the first time it is shown in this session. What
   * makes the effect worth having is that the words are arriving; replaying it
   * every time the component remounts — a tab switch, a trip to another page
   * and back, where the text comes straight from the query cache — reads as a
   * page that cannot settle.
   */
  once?: boolean;
};

/**
 * Texts already revealed under `once`, newest last. Module scope: it must
 * outlive the components that read it, since remounting is exactly the case it
 * exists to answer. Capped — a long session on many entities would otherwise
 * hold every briefing ever shown.
 */
const revealedTexts = new Set<string>();
const REVEALED_LIMIT = 100;

function markRevealed(text: string) {
  revealedTexts.delete(text);
  revealedTexts.add(text);
  if (revealedTexts.size > REVEALED_LIMIT) {
    const oldest = revealedTexts.values().next().value;
    if (oldest !== undefined) revealedTexts.delete(oldest);
  }
}

export type Typewriter = {
  /** What to render right now — a prefix of `text`, on a word boundary. */
  text: string;
  /** Still revealing; hosts draw a caret while this holds. */
  isTyping: boolean;
};

/** Word (with its trailing whitespace) — the unit the reveal advances by. */
const WORD = /\S+\s*/g;

/**
 * Reveals text the way a model writes it: word by word rather than all at once.
 *
 * Words, not characters — a character reveal makes markdown flicker through
 * half-written markers and reads as a stutter at this size. Whitespace rides
 * with the word before it, so what is rendered is always a clean prefix of the
 * source and line breaks land with the word that ends the line.
 *
 * The run restarts whenever the text itself changes; an identical string coming
 * back from a refetch is the same value, so a re-render never re-types. With
 * `once`, a text stays revealed for the rest of the session — see the option.
 * `prefers-reduced-motion` skips the animation entirely.
 */
export function useTypewriter(
  text: string | null | undefined,
  {
    intervalMs = 24,
    maxDurationMs = 2500,
    enabled = true,
    once = false,
  }: UseTypewriterOptions = {},
): Typewriter {
  // Runtime guard, not just types: axios JSON-parses any parseable body, so a
  // "string" endpoint can hand over an object/number — that must degrade to an
  // empty reveal, not crash the page in `.match` (QF-12).
  const source = typeof text === "string" ? text : "";
  const words = useMemo(() => source.match(WORD) ?? [], [source]);
  const reducedMotion = usePrefersReducedMotion();
  const animate =
    enabled && !reducedMotion && words.length > 1 && !(once && revealedTexts.has(source));

  const [revealed, setRevealed] = useState(() => (animate ? 0 : words.length));

  useEffect(() => {
    if (!animate) {
      setRevealed(words.length);
      return;
    }

    // Marked as it starts, not as it ends: leaving the page mid-reveal and
    // coming back should land on the finished text, not start over.
    if (once) markRevealed(source);
    setRevealed(0);
    const ticks = Math.max(1, Math.floor(maxDurationMs / intervalMs));
    const perTick = Math.max(1, Math.ceil(words.length / ticks));

    const timer = setInterval(() => {
      setRevealed((previous) => {
        const next = previous + perTick;
        if (next >= words.length) clearInterval(timer);
        return Math.min(next, words.length);
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [animate, words, source, once, intervalMs, maxDurationMs]);

  const isTyping = revealed < words.length;

  return {
    // Slicing the source itself past the end keeps the final frame byte-exact,
    // including any trailing whitespace the word split would have dropped.
    text: isTyping ? words.slice(0, revealed).join("") : source,
    isTyping,
  };
}

/** True when the OS asks for less animation — respected by every reveal here. */
function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return reduced;
}
