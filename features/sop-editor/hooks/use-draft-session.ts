"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";

import { sopDraftApi, type SopDraft } from "@/entities/sop";
import { logger } from "@/shared/lib";

import { draftProblemOf } from "../lib/draft-problem";
import {
  AUTOSAVE_DEBOUNCE_MS,
  AUTOSAVE_MAX_WAIT_MS,
  LOCK_RENEW_AFTER_MS,
  draftSessionReducer,
  initialDraftSession,
  isSessionStopped,
  type DraftSessionEvent,
  type DraftSessionState,
} from "../lib/draft-session";
import { pruneSopContent, type SopContentNode } from "../model/content-allowlist";

/** How often the idle check runs; the lock is taken again once `LOCK_RENEW_AFTER_MS` passed without a save. */
const RENEW_CHECK_MS = 15_000;

const serialize = (content: SopContentNode) => JSON.stringify(pruneSopContent(content));

/** The editor's document (a ProseMirror node): immutable, so holding the latest one costs nothing. */
export interface SopDocSnapshot {
  toJSON: () => unknown;
}

export interface DraftSession {
  state: DraftSessionState;
  /** The editor's document on open and after its own changes (block ids) — the baseline for "nothing changed". */
  setBaseline: (doc: SopDocSnapshot) => void;
  /** A user edit, with the document after it: schedules the autosave (~1.5 s after typing stops, at most ~10 s later). */
  markEdited: (doc: SopDocSnapshot) => void;
  /** Saves what is pending now; resolves `true` when the draft on the server is what is open. */
  flush: () => Promise<boolean>;
  /** Take the lock again and reopen the draft (Try again / Reload: unsaved edits are dropped). */
  reload: () => void;
}

/**
 * The editor's lock + autosave (backend handoff 20, "Editing: one editor at a
 * time"). On open `POST …/draft/lock {take}` — its answer is the draft the
 * editor opens with (409: someone else edits); autosave `PUT …/draft` with the
 * last answered `revision` as `base_revision`; an idle editor takes the lock
 * again every minute (every save renews it too); on close `{release}` — after
 * the pending edits are saved, and as a `keepalive` request when the page goes.
 * Every request runs on one chain, in order: one save in flight, a release can
 * never overtake the take after it (StrictMode mounts twice), and a save's
 * body is built when it is sent, from the latest revision.
 */
export function useDraftSession(sopUuid: string, language: string): DraftSession {
  const stateRef = useRef<DraftSessionState>(initialDraftSession);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const dispatch = useCallback((event: DraftSessionEvent) => {
    stateRef.current = draftSessionReducer(stateRef.current, event);
    rerender();
  }, []);

  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const enqueue = useCallback(<T>(task: () => Promise<T>): Promise<T> => {
    const run = chain.current.then(task);
    // The chain only orders the requests; each task handles its own failure.
    chain.current = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }, []);

  /**
   * The latest document, kept here rather than read from the editor at send
   * time: the save on leaving runs after the editor is gone.
   */
  const latestDoc = useRef<SopDocSnapshot | null>(null);
  const lastSent = useRef<string | null>(null);
  const lastRenewAt = useRef(0);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const maxWaitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    if (maxWaitTimer.current) clearTimeout(maxWaitTimer.current);
    debounceTimer.current = null;
    maxWaitTimer.current = null;
  }, []);

  const take = useCallback(
    () =>
      enqueue(async () => {
        dispatch({ type: "takeStarted" });
        try {
          const draft = await sopDraftApi.take(sopUuid, language);
          lastRenewAt.current = Date.now();
          lastSent.current = serialize(draft.content as SopContentNode);
          // The editor opened on this draft hands its document over on create.
          latestDoc.current = null;
          dispatch({ type: "taken", draft });
        } catch (error) {
          dispatch({
            type: "takeRefused",
            problem: draftProblemOf(error, "Couldn't open the draft."),
          });
        }
      }),
    [dispatch, enqueue, language, sopUuid],
  );

  /** One save, run on the chain. */
  const saveNow = useCallback(async (): Promise<boolean> => {
    const state = stateRef.current;
    if (isSessionStopped(state)) return false;
    if (!state.dirty) return !state.problem;
    const doc = latestDoc.current;
    if (!doc) return false;
    const content = pruneSopContent(doc.toJSON() as SopContentNode);
    const json = JSON.stringify(content);
    if (json === lastSent.current) {
      dispatch({ type: "unchanged" });
      return !stateRef.current.problem;
    }
    dispatch({ type: "saveStarted" });
    try {
      const draft: SopDraft = await sopDraftApi.save(sopUuid, {
        language,
        base_revision: stateRef.current.revision,
        content,
      });
      lastSent.current = json;
      lastRenewAt.current = Date.now();
      dispatch({ type: "saved", draft });
      return true;
    } catch (error) {
      dispatch({ type: "saveFailed", problem: draftProblemOf(error) });
      return false;
    }
  }, [dispatch, language, sopUuid]);

  const flush = useCallback(() => {
    clearTimers();
    return enqueue(saveNow);
  }, [clearTimers, enqueue, saveNow]);

  const markEdited = useCallback(
    (doc: SopDocSnapshot) => {
      if (isSessionStopped(stateRef.current)) return;
      latestDoc.current = doc;
      dispatch({ type: "edited" });
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      debounceTimer.current = setTimeout(() => void flush(), AUTOSAVE_DEBOUNCE_MS);
      maxWaitTimer.current ??= setTimeout(() => void flush(), AUTOSAVE_MAX_WAIT_MS);
    },
    [dispatch, flush],
  );

  const setBaseline = useCallback((doc: SopDocSnapshot) => {
    latestDoc.current = doc;
    if (!stateRef.current.dirty) lastSent.current = serialize(doc.toJSON() as SopContentNode);
  }, []);

  const renew = useCallback(
    () =>
      enqueue(async () => {
        const state = stateRef.current;
        if (isSessionStopped(state)) return;
        try {
          const draft = await sopDraftApi.take(sopUuid, language);
          lastRenewAt.current = Date.now();
          dispatch({ type: "renewed", draft });
        } catch (error) {
          dispatch({
            type: "takeRefused",
            problem: draftProblemOf(error, "Couldn't keep the draft open for editing."),
          });
        }
      }),
    [dispatch, enqueue, language, sopUuid],
  );

  const reload = useCallback(() => {
    clearTimers();
    void take();
  }, [clearTimers, take]);

  // Open: take the lock. Close: save what is pending, then release it.
  useEffect(() => {
    void take();
    return () => {
      clearTimers();
      void enqueue(saveNow);
      void enqueue(async () => {
        if (stateRef.current.lock !== "held") return;
        try {
          await sopDraftApi.release(sopUuid, language);
        } catch (error) {
          // Best effort: an unrenewed lock frees itself after 2 minutes.
          logger.captureException(error, { source: "sop-editor.release" });
        }
      });
    };
  }, [clearTimers, enqueue, language, saveNow, sopUuid, take]);

  // An idle editor keeps its lock: every save renews it, this covers the pauses.
  useEffect(() => {
    const timer = setInterval(() => {
      const state = stateRef.current;
      if (isSessionStopped(state) || state.saving || state.dirty) return;
      if (Date.now() - lastRenewAt.current >= LOCK_RENEW_AFTER_MS) void renew();
    }, RENEW_CHECK_MS);
    return () => clearInterval(timer);
  }, [renew]);

  // Leaving the page: the browser's prompt while edits are unsent; the lock
  // released as the page goes, taken again if it comes back from the cache.
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      const state = stateRef.current;
      if (state.lock === "held" && (state.dirty || state.saving)) event.preventDefault();
    };
    const onPageHide = () => {
      if (stateRef.current.lock !== "held") return;
      sopDraftApi.releaseOnExit(sopUuid, language).catch((error: unknown) => {
        logger.captureException(error, { source: "sop-editor.release-on-exit" });
      });
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) void renew();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [language, renew, sopUuid]);

  return {
    state: stateRef.current,
    setBaseline,
    markEdited,
    flush,
    reload,
  };
}
