"use client";

import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { CircleAlert } from "lucide-react";

import {
  breadcrumb,
  getApiErrorMessage,
  httpStatusOf,
  isCanceledError,
  isExpectedHttpError,
  logger,
} from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import { Button } from "@/shared/ui/components/button";
import { useScopeKeyOptional } from "@/shared/tenancy";
import { useIsAuthenticated } from "@/entities/user";
import {
  readIsTelegramConnected,
  readTelegramSessions,
} from "@/features/telegram/model/telegram-sessions";
import { fetchTelegramTermsAccepted } from "@/features/telegram/model/telegram-terms";

import {
  useTelegramAuthStage,
  useActiveTelegramSession,
  useTelegramAuthActions,
} from "../hooks/use-telegram-auth";
import { useTelegramAttributesQuery } from "@/entities/telegram-attribute";

interface TelegramProviderProps {
  children: React.ReactNode;
}

/** 401/403 mean the session itself is gone or forbidden — the connect flow is the right next step. */
const isAuthTypeFailure = (error: unknown): boolean => {
  const status = httpStatusOf(error);
  return status === 401 || status === 403;
};

/**
 * Global Telegram session + attribute bootstrap.
 * Fetches only when the user is authenticated (avoids calls on public routes).
 */
export function TelegramProvider({ children }: TelegramProviderProps) {
  const authStage = useTelegramAuthStage();
  const activeSession = useActiveTelegramSession();
  const { fetchSessions, setAuthStage } = useTelegramAuthActions();
  // The one place that fetches the chat links; every other consumer reads
  // the same cache entry without a request of its own. Same gate the
  // imperative `fetchAttributes()` call used to sit behind.
  const attributesQuery = useTelegramAttributesQuery(
    Boolean(activeSession) && authStage === "ready",
  );
  const isAuthenticated = useIsAuthenticated();
  // The scope the API client will send (`X-Company-IDs` comes from the URL);
  // `null` outside `/[org]` — this provider sits in the root layout, so it is
  // also mounted on /login and /callback.
  const scopeKey = useScopeKeyOptional();
  // Bumped by the "Retry" toast action so the bootstrap effect re-runs even
  // when the stage was deliberately left at "checking" (F090).
  const [bootstrapAttempt, setBootstrapAttempt] = useState(0);

  useEffect(() => {
    // Wait for an organization in the URL: a request sent before it has one
    // goes out without `X-Company-IDs`, and its answer would settle the stage.
    if (!isAuthenticated || !scopeKey) {
      return;
    }

    const initTelegram = async () => {
      if (authStage !== "checking") return;
      // Consent decides the first screen whether or not the sessions call
      // succeeds, so it is read before it. Read, never subscribed to: a
      // `useTelegramTermsAccepted()` here would flip false → true as the read
      // resolves and re-enter this effect while the first pass is still running.
      //
      // `null` means the settings read failed. Only a definite `false` opens
      // the terms screen — an outage on that endpoint must not lock a connected
      // user out of their chat over consent they have already given.
      const terms = await fetchTelegramTermsAccepted();
      try {
        const sessions = await fetchSessions();
        const isConnected = sessions.some((session) => session.is_active);
        if (terms === false) {
          setAuthStage("terms");
        } else if (isConnected) {
          setAuthStage("ready");
        } else if (sessions.length > 0) {
          // Disconnected accounts stay listed — offer them back, not a new SMS login.
          setAuthStage("select-session");
        } else {
          setAuthStage("phone");
        }
      } catch (error) {
        if (isCanceledError(error)) return;
        // The QueryCache already reported the HTTP failure — this only catches a
        // store/mapping throw (idempotent otherwise).
        logger.captureException(error, { source: "telegram-provider/sessions" });

        if (isAuthTypeFailure(error)) {
          // The Telegram session is genuinely unusable — walk the user through
          // connecting again.
          setAuthStage(terms === false ? "terms" : "phone");
          return;
        }

        // 5xx / network: nothing is wrong with the user's Telegram link, so do NOT
        // degrade a connected user to the phone step (F090) — a session list
        // already in the query cache keeps the chat usable in "ready". A
        // never-connected user has nothing to lose and must not be parked on
        // "checking" (the chat trigger stays disabled there), so they land on
        // the connect step and get a Retry too.
        const isConnected = readIsTelegramConnected();
        breadcrumb(
          "telegram.auth",
          isConnected
            ? "sessions bootstrap failed — stage kept"
            : "sessions bootstrap failed — not connected, connect step shown",
          { status: httpStatusOf(error), isConnected },
          "warning",
        );
        setAuthStage(
          isConnected
            ? "ready"
            : terms === false
              ? "terms"
              : readTelegramSessions().length > 0
                ? "select-session"
                : "phone",
        );

        const message = getApiErrorMessage(error, "Could not check your Telegram connection.");
        // Same trail `showApiErrorToast` leaves — this toast just adds a Retry action.
        breadcrumb("ui.toast", message, { status: httpStatusOf(error) }, "error");
        toast.custom(
          (toastId) => (
            <div className="flex items-center gap-3 rounded-md border border-red-500/50 bg-background px-4 py-3 text-red-600 shadow-lg">
              <p className="text-sm">
                <CircleAlert
                  className="me-3 -mt-0.5 inline-flex opacity-60"
                  size={16}
                  aria-hidden="true"
                />
                {message}
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  toast.dismiss(toastId);
                  setAuthStage("checking");
                  setBootstrapAttempt((n) => n + 1);
                }}
              >
                Retry
              </Button>
            </div>
          ),
          {
            // The only way to re-run the bootstrap — Sonner's default 4 s would
            // take the action away before the user reads it; dismissed on click.
            duration: Infinity,
          },
        );
      }
    };

    void initTelegram();
  }, [isAuthenticated, scopeKey, authStage, fetchSessions, setAuthStage, bootstrapAttempt]);

  /**
   * The chat panel reads the same error off the cache, but a panel the user has
   * not opened says nothing — so a failed load still gets a toast, as it did
   * when the fetch was imperative. Keyed on `errorUpdatedAt` so a retry that
   * fails again is reported again, and a re-render is not.
   */
  const attributesError = attributesQuery.error;
  const attributesErrorAt = attributesQuery.errorUpdatedAt;
  useEffect(() => {
    if (!attributesError) return;
    if (isCanceledError(attributesError)) return;
    logger.captureException(attributesError, { source: "telegram-provider/attributes" });
    if (!isExpectedHttpError(attributesError)) {
      showApiErrorToast(attributesError, "Could not load your Telegram chat links.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one toast per failure, not per render
  }, [attributesErrorAt]);

  return <>{children}</>;
}
