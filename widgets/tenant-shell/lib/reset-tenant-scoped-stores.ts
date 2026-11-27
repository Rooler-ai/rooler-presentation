/**
 * Zustand stores that still hold per-tenant UI/server cache (pre–full TanStack migration).
 * Cleared when the organization changes under a mounted shell — see
 * `widgets/tenant-shell/ui/tenant-shell.tsx`. A company-selection change
 * clears nothing: a store holding company-scoped rows keys them itself.
 */
export const resetTenantScopedLegacyStores = async (): Promise<void> => {
  if (typeof window === "undefined") return;

  const { useGrossBoardStore } = await import("@/entities/gross-board");
  const gross = useGrossBoardStore.getState();
  // No refresh here: `reset()` clears the filters, and the board refetches on mount.
  gross.reset();

  const { useEmailThreadsStore } = await import("@/entities/email");
  useEmailThreadsStore.getState().reset();

  const { useTelegramAuthFlowStore } =
    await import("@/features/telegram/model/stores/telegram-auth-flow.store");
  // Only the connect-flow stage/phone fields live here now — the session list
  // it used to hold goes with the `telegramKeys.root` sweep below.
  useTelegramAuthFlowStore.getState().reset();

  // Telegram sessions, messages, dialogs and attributes, and the email grants
  // and attributes, live in the query cache now, not in stores. Their keys sit
  // under `telegramKeys.root` (`["telegram"]`) and `emailKeys.root` (`["email"]`)
  // for every scope, so dropping those two prefixes is their whole cleanup —
  // the `reset()` calls that used to do it went with the stores.
  const { queryClient } = await import("@/shared/api/query-client");
  const { telegramKeys } = await import("@/features/telegram/model/query-keys");
  const { emailKeys } = await import("@/features/email/api/query-keys");
  queryClient.removeQueries({ queryKey: telegramKeys.root });
  queryClient.removeQueries({ queryKey: emailKeys.root });
};
