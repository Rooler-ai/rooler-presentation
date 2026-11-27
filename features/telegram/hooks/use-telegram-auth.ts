"use client";

/**
 * Telegram Authentication Hooks
 *
 * The one surface the UI uses for "am I connected, which account, what step of
 * the connect flow am I on". It reads from three places now, not one store:
 *
 * - the **session list** in the query cache (`model/telegram-sessions.ts`) —
 *   sessions, the active one, `isConnected`;
 * - the **flow store** (`model/stores/telegram-auth-flow.store.ts`) — stage,
 *   phone number, phone hash, step errors. UI state, not persisted;
 * - **consent** (`model/telegram-terms.ts`) — `telegram_terms_accepted` on the
 *   user's settings row, which is the only file that knows that.
 *
 * The hook names and `useTelegramAuthActions()`'s shape are the ones the old
 * store's façade had, so the chat panel, the integration card and the session
 * switcher kept working unchanged.
 *
 * @example
 * ```tsx
 * const isConnected = useIsTelegramConnected();
 * const { startAuth, verifyCode } = useTelegramAuthActions();
 * const activeSession = useActiveTelegramSession();
 * ```
 */

import { useMemo } from "react";

import {
  useTelegramAuthFlowStore,
  selectAuthStage,
  selectError,
  selectIsSubmitting,
  selectPhoneNumber,
} from "../model/stores/telegram-auth-flow.store";
import { refreshTelegramSessions } from "../model/telegram-sessions";
import { useAcceptTelegramTerms } from "../model/telegram-terms";
import {
  useActivateTelegramSession,
  useDeleteTelegramSession,
  useDisconnectTelegramSession,
  useIsTelegramSessionsBusy,
} from "./use-telegram-sessions";

export {
  useTelegramSessions,
  useActiveTelegramSession,
  useIsTelegramConnected,
} from "./use-telegram-sessions";
export { useTelegramTermsAccepted } from "../model/telegram-terms";

/** Zustand actions never change identity — grabbing them once keeps the
 *  façade object stable for the effects that depend on it. */
const flowActions = useTelegramAuthFlowStore.getState();

/**
 * Get current auth stage
 * @returns Current TelegramAuthStage
 */
export const useTelegramAuthStage = () => useTelegramAuthFlowStore(selectAuthStage);

/**
 * Loading state — a connect step in flight, or a session request (list refresh,
 * activate, disconnect, delete). The old store had one flag for both.
 */
export const useIsTelegramLoading = (): boolean => {
  const isSubmitting = useTelegramAuthFlowStore(selectIsSubmitting);
  const isSessionsBusy = useIsTelegramSessionsBusy();
  return isSubmitting || isSessionsBusy;
};

/**
 * Get error message
 * @returns Error string or null
 */
export const useTelegramError = () => useTelegramAuthFlowStore(selectError);

/**
 * Get the phone number entered during auth
 * @returns Phone number string
 */
export const useTelegramPhoneNumber = () => useTelegramAuthFlowStore(selectPhoneNumber);

/**
 * Get auth actions only (no state).
 *
 * `acceptTerms` is async: it PATCHes the user's settings row, and the callers
 * advance the stage only once it lands.
 */
export const useTelegramAuthActions = () => {
  const acceptTerms = useAcceptTelegramTerms();
  const { mutateAsync: activateSession } = useActivateTelegramSession();
  const { mutateAsync: disconnectSession } = useDisconnectTelegramSession();
  const { mutateAsync: deleteSession } = useDeleteTelegramSession();

  const {
    startAuth,
    resendCode,
    verifyCode,
    verify2FA,
    setAuthStage,
    setError,
    clearError,
    reset,
  } = flowActions;

  return useMemo(
    () => ({
      acceptTerms,
      startAuth,
      resendCode,
      verifyCode,
      verify2FA,
      fetchSessions: refreshTelegramSessions,
      activateSession: (uuid: string) => activateSession(uuid),
      disconnectSession: (uuid: string) => disconnectSession(uuid),
      deleteSession: (uuid: string) => deleteSession(uuid),
      setAuthStage,
      setError,
      clearError,
      reset,
    }),
    [
      acceptTerms,
      activateSession,
      disconnectSession,
      deleteSession,
      startAuth,
      resendCode,
      verifyCode,
      verify2FA,
      setAuthStage,
      setError,
      clearError,
      reset,
    ],
  );
};
