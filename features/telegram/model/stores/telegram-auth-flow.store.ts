/**
 * The Telegram connect flow — UI state only.
 *
 * What is left of `telegram-auth.store.ts` after the server half moved to the
 * query cache. A stage machine (`terms → phone → otp → 2fa → ready`) plus the
 * two values that only exist between two steps of it: the phone number the
 * user typed and the `phone_hash` Telegram hands back with the code. None of
 * that is server state, none of it should survive a reload, so this store is
 * NOT persisted — the sessions it used to keep on disk live in
 * `telegramKeys.sessions(scopeKey)` and consent lives in `model/telegram-terms.ts`.
 *
 * The four step calls stay here: each one drives the stage, and the only cache
 * it touches is the session list it just created (`refreshTelegramSessions`).
 */
import { create } from "zustand";

import type {
  TelegramAuthResponse,
  TelegramAuthStartResponse,
} from "@/shared/api/generated/models";
import {
  integrationsTelegramResendCode,
  integrationsTelegramStart,
  integrationsTelegramVerify,
  integrationsTelegramVerify2fa,
} from "@/shared/api/generated/integrations/integrations";
import { logger } from "@/shared/lib";
import { httpStatusOf } from "@/shared/lib/monitoring";

import { refreshTelegramSessions, selectTelegramSession } from "../telegram-sessions";

const SERVICE_DOWN_MESSAGE = "Telegram can't be reached right now. Try again in a moment.";

/**
 * telegram-service refusals (wrong code, flood wait, bad phone) arrive as a 400
 * whose `detail` says why — shown as-is. `fallback` names the step's usual
 * refusal, so it is only used for a 400 without a message; anything else
 * (502 service unreachable, network) must not read as "wrong code".
 */
function extractErrorMessage(error: unknown, fallback: string): string {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === "string" && detail.trim() !== "") return detail;
  return httpStatusOf(error) === 400 ? fallback : SERVICE_DOWN_MESSAGE;
}

/**
 * The account a finished verify step created becomes the one in use. The
 * account exists by now, so a failed list refresh is reported, not shown as a
 * wrong code — the next bootstrap or poll picks the account up.
 */
const adoptNewSession = async (response: TelegramAuthResponse): Promise<void> => {
  if (response.session_id) selectTelegramSession(response.session_id);
  await refreshTelegramSessions().catch((error: unknown) => {
    logger.captureException(error, { source: "telegram-auth-flow/refresh-after-verify" });
  });
};

export type TelegramAuthStage =
  "checking" | "terms" | "sorry" | "select-session" | "phone" | "otp" | "2fa" | "ready";

export interface TelegramAuthFlowState {
  authStage: TelegramAuthStage;
  phoneNumber: string;
  phoneHash: string;
  /** A step request is in flight — the step forms' spinner. */
  isSubmitting: boolean;
  error: string | null;

  startAuth: (phoneNumber: string) => Promise<TelegramAuthStartResponse>;
  resendCode: () => Promise<TelegramAuthStartResponse>;
  verifyCode: (code: string) => Promise<TelegramAuthResponse>;
  verify2FA: (password: string) => Promise<TelegramAuthResponse>;

  setAuthStage: (stage: TelegramAuthStage) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
  reset: () => void;
}

const initialState = {
  authStage: "checking" as TelegramAuthStage,
  phoneNumber: "",
  phoneHash: "",
  isSubmitting: false,
  error: null,
};

export const useTelegramAuthFlowStore = create<TelegramAuthFlowState>()((set, get) => ({
  ...initialState,

  startAuth: async (phoneNumber: string) => {
    set({ isSubmitting: true, error: null, phoneNumber });

    try {
      const response = await integrationsTelegramStart({
        phone_number: phoneNumber,
      });

      set({
        phoneHash: response.phone_hash ?? "",
        authStage: "otp",
        isSubmitting: false,
      });

      return response;
    } catch (error) {
      set({
        error: extractErrorMessage(error, "Failed to start authentication"),
        isSubmitting: false,
      });
      throw error;
    }
  },

  resendCode: async () => {
    const { phoneNumber } = get();
    set({ isSubmitting: true, error: null });

    try {
      const response = await integrationsTelegramResendCode({
        phone_number: phoneNumber,
      });

      set({
        phoneHash: response.phone_hash ?? "",
        isSubmitting: false,
      });

      return response;
    } catch (error) {
      set({
        error: extractErrorMessage(error, "Failed to resend code"),
        isSubmitting: false,
      });
      throw error;
    }
  },

  verifyCode: async (code: string) => {
    const { phoneNumber, phoneHash } = get();
    set({ isSubmitting: true, error: null });

    try {
      const response = await integrationsTelegramVerify({
        phone_number: phoneNumber,
        phone_hash: phoneHash,
        verification_code: code,
      });

      if (response.requires_2fa) {
        set({
          authStage: "2fa",
          isSubmitting: false,
        });
        return response;
      }

      set({ isSubmitting: false });
      // The account this flow just linked — the list is what "connected" means.
      await adoptNewSession(response);
      set({
        authStage: "ready",
        phoneNumber: "",
        phoneHash: "",
      });

      return response;
    } catch (error) {
      set({
        error: extractErrorMessage(error, "Invalid verification code"),
        isSubmitting: false,
      });
      throw error;
    }
  },

  verify2FA: async (password: string) => {
    const { phoneNumber, phoneHash } = get();
    set({ isSubmitting: true, error: null });

    try {
      const response = await integrationsTelegramVerify2fa({
        phone_number: phoneNumber,
        phone_hash: phoneHash,
        password,
      });

      set({ isSubmitting: false });
      await adoptNewSession(response);
      set({
        authStage: "ready",
        phoneNumber: "",
        phoneHash: "",
      });

      return response;
    } catch (error) {
      set({
        error: extractErrorMessage(error, "Invalid 2FA password"),
        isSubmitting: false,
      });
      throw error;
    }
  },

  setAuthStage: (stage: TelegramAuthStage) => {
    set({ authStage: stage });
  },

  setError: (error: string | null) => {
    set({ error });
  },

  clearError: () => {
    set({ error: null });
  },

  /**
   * Back to "checking" so the provider re-runs its bootstrap against whatever
   * the new tenant's session list says. Consent is not touched — it is not
   * this store's state any more (`model/telegram-terms.ts`).
   */
  reset: () => {
    set({ ...initialState });
  },
}));

export const selectAuthStage = (state: TelegramAuthFlowState) => state.authStage;
export const selectPhoneNumber = (state: TelegramAuthFlowState) => state.phoneNumber;
export const selectIsSubmitting = (state: TelegramAuthFlowState) => state.isSubmitting;
export const selectError = (state: TelegramAuthFlowState) => state.error;
