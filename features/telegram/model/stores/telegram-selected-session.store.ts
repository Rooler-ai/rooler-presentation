/**
 * Which running Telegram account the messaging screens use.
 *
 * Several accounts can run at once — a session's `is_active` means "its client
 * is running", not "the one in use" — and every messaging call names its
 * session, so the choice is the client's. Persisted so a reload keeps it. It is
 * only a uuid and never trusted on its own: `activeSessionOf` falls back to the
 * first running account when it is missing, stopped or someone else's.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface TelegramSelectedSessionState {
  uuid: string | null;
  select: (uuid: string | null) => void;
}

export const useTelegramSelectedSessionStore = create<TelegramSelectedSessionState>()(
  persist(
    (set) => ({
      uuid: null,
      select: (uuid) => set({ uuid }),
    }),
    {
      name: "rooler-telegram-selected-session",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ uuid: state.uuid }),
    },
  ),
);

export const selectSelectedSessionUuid = (state: TelegramSelectedSessionState) => state.uuid;
