"use client";

import { useCallback, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { BodyHrHiringPublicSubmitPevEmployerAnswer } from "@/shared/api/generated/models";
import { httpStatusOf, saveObjectUrl } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";

import { pevEmployerApi, pevEmployerKeys } from "../api/pev-employer";
import type { PevEmployerPage } from "../model/pev-employer";

/*
 * The page session (30 minutes from a verified code) is kept in sessionStorage
 * per token, so a reload inside those minutes does not ask for a new code. It
 * is only a convenience: storage can be missing (private window) and the
 * backend is the judge — a GET answering `session_active: false` drops it.
 */
export type PevSession = { session: string; expiresAt: string };

const storageKey = (token: string) => `hiring-public:pev-response:${token}`;

function readStoredSession(token: string): PevSession | null {
  try {
    const raw = window.sessionStorage.getItem(storageKey(token));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PevSession>;
    if (typeof parsed.session !== "string" || typeof parsed.expiresAt !== "string") return null;
    return new Date(parsed.expiresAt).getTime() > Date.now()
      ? { session: parsed.session, expiresAt: parsed.expiresAt }
      : null;
  } catch {
    // Storage blocked or a garbled entry: the page asks for a code instead.
    return null;
  }
}

function writeStoredSession(token: string, value: PevSession | null) {
  try {
    if (value) window.sessionStorage.setItem(storageKey(token), JSON.stringify(value));
    else window.sessionStorage.removeItem(storageKey(token));
  } catch {
    // Storage blocked: the session lives in memory for this tab only.
  }
}

/** The page session for a link: what is stored, and setters that keep storage in step. */
export function usePevSession(token: string) {
  const [value, setValue] = useState<PevSession | null>(() =>
    typeof window === "undefined" ? null : readStoredSession(token),
  );
  const save = useCallback(
    (next: PevSession) => {
      writeStoredSession(token, next);
      setValue(next);
    },
    [token],
  );
  const clear = useCallback(() => {
    writeStoredSession(token, null);
    setValue(null);
  }, [token]);
  return { session: value?.session ?? null, expiresAt: value?.expiresAt ?? null, save, clear };
}

/**
 * The link's state. Every read is logged as an open, and every step below writes
 * its answer into this cache — it never refetches on its own.
 */
export function usePevEmployerPageQuery(token: string, session: string | null) {
  return useQuery({
    queryKey: pevEmployerKeys.page(token),
    queryFn: () => pevEmployerApi.open(token, session),
    enabled: Boolean(token),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/** 409 answered / no email, 410 gone, 423 locked, 404 unknown: the link's state moved — reread it. */
const LINK_STATE_STATUSES = new Set([404, 409, 410, 423]);
export const isLinkStateError = (error: unknown) =>
  LINK_STATE_STATUSES.has(httpStatusOf(error) ?? 0);

/** Statuses a step shows inline with the backend's sentence; the rest toast. */
const INLINE_STATUSES = new Set([401, 404, 409, 410, 422, 423, 429]);
export const isInlineError = (error: unknown) => INLINE_STATUSES.has(httpStatusOf(error) ?? 0);

function usePageCache(token: string) {
  const queryClient = useQueryClient();
  const key = pevEmployerKeys.page(token);
  return {
    patch: (patch: (old: PevEmployerPage) => PevEmployerPage) =>
      queryClient.setQueryData<PevEmployerPage>(key, (old) => old && patch(old)),
    current: () => queryClient.getQueryData<PevEmployerPage>(key),
    reread: () => queryClient.invalidateQueries({ queryKey: key }),
  };
}

/** Email (or re-email) the 6-digit code. 429 = one a minute / five a day. */
export function useSendPevCodeMutation(token: string) {
  const cache = usePageCache(token);
  return useMutation({
    mutationKey: ["hiring-public", "pev-response", "code"],
    mutationFn: () => pevEmployerApi.sendCode(token),
    onSuccess: (sent) =>
      cache.patch((old) => ({
        ...old,
        state: old.state === "needs_code" ? "code_sent" : old.state,
        masked_email: sent.masked_email ?? old.masked_email,
        code_expires_at: sent.code_expires_at,
      })),
    onError: (error) => {
      if (isLinkStateError(error)) void cache.reread();
      if (!isInlineError(error)) showApiErrorToast(error, "Could not send the code.");
    },
  });
}

/**
 * Check the code. A wrong one says how many tries are left (422); an expired one
 * asks for a new code (410); the fifth wrong one locks the link (423).
 */
export function useVerifyPevCodeMutation(token: string, onSession: (value: PevSession) => void) {
  const cache = usePageCache(token);
  return useMutation({
    mutationKey: ["hiring-public", "pev-response", "verify"],
    mutationFn: (code: string) => pevEmployerApi.verify(token, code),
    onSuccess: (result) => {
      onSession({ session: result.session, expiresAt: result.session_expires_at });
      // The code is spent: a later re-verify starts from "send a code".
      cache.patch((old) => ({
        ...old,
        state: old.state === "code_sent" ? "needs_code" : old.state,
        code_expires_at: null,
        session_active: true,
        summary: result.summary,
      }));
    },
    onError: (error) => {
      const status = httpStatusOf(error);
      // Re-verifying inside the answer form (the session ended, the summary is still
      // cached): a reread would come back without the summary and unmount the form
      // with its answers. An expired code only needs a new one; a link that went
      // away shows up on the next "send a code".
      const inForm = Boolean(cache.current()?.summary);
      if (status === 410) {
        cache.patch((old) => ({ ...old, state: "needs_code", code_expires_at: null }));
        if (!inForm) void cache.reread();
      }
      if (status === 409 || status === 423 || status === 404) void cache.reread();
      if (!isInlineError(error)) showApiErrorToast(error, "Could not check the code.");
    },
  });
}

/**
 * Submit the answer (single submit). 401 = the session ended (the form stays,
 * the caller re-verifies and resends); 422 names the `field`.
 */
export function useSubmitPevAnswerMutation(token: string) {
  const cache = usePageCache(token);
  return useMutation({
    mutationKey: ["hiring-public", "pev-response", "submit"],
    mutationFn: ({
      session,
      body,
    }: {
      session: string;
      body: BodyHrHiringPublicSubmitPevEmployerAnswer;
    }) => pevEmployerApi.submit(token, session, body),
    onSuccess: (submitted) =>
      cache.patch((old) => ({
        ...old,
        state: "answered",
        session_active: true,
        submitted,
      })),
    onError: (error) => {
      if (isLinkStateError(error)) void cache.reread();
      if (!isInlineError(error)) showApiErrorToast(error, "Could not send your answer.");
    },
  });
}

export type PevPdfKind = "copy" | "release";

/** Fetch one of the two PDFs as a blob (the session rides in a header) and save it. */
export function useDownloadPevPdfMutation(token: string, onSessionEnded: () => void) {
  return useMutation({
    mutationKey: ["hiring-public", "pev-response", "pdf"],
    mutationFn: async ({
      kind,
      session,
      reference,
    }: {
      kind: PevPdfKind;
      session: string;
      reference: string;
    }) => {
      const blob =
        kind === "copy"
          ? await pevEmployerApi.copyPdf(token, session)
          : await pevEmployerApi.releasePdf(token, session);
      const url = URL.createObjectURL(blob);
      try {
        // The backend's own names (Content-Disposition is not readable cross-origin).
        saveObjectUrl(url, kind === "copy" ? `pev_answer_${reference}.pdf` : "driver_release.pdf");
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    onError: (error, { kind }) => {
      if (httpStatusOf(error) === 401) onSessionEnded();
      showApiErrorToast(
        error,
        kind === "copy"
          ? "Could not download your copy."
          : "Could not download the signed release.",
      );
    },
  });
}
