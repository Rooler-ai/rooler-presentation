import { useIsMutating } from "@tanstack/react-query";

import { useTaskStore } from "@/entities/task/model/task-store";

import { ACCOUNTING_SYNC_MUTATION_KEY } from "../api/query-keys";
import { isAccountingSyncTaskActive } from "../model/sync-task";

/**
 * Is a sync on its way — being started, or running as a background task?
 *
 * One sync at a time in this tab: an invoice and its payments are booked
 * together, and two runs at once would each try to book the invoice. Every
 * Sync control waits while this is true; the card in the bottom corner shows
 * the one that runs.
 *
 * A courtesy, not a lock: it knows this tab's tasks only. A dismissed card,
 * another tab or another user is not held back — keeping two jobs off one
 * document is the backend's to guarantee.
 */
export const useAccountingSyncBusy = (): boolean => {
  const starting = useIsMutating({ mutationKey: ACCOUNTING_SYNC_MUTATION_KEY }) > 0;
  const running = useTaskStore((state) =>
    Object.values(state.tasks).some(isAccountingSyncTaskActive),
  );
  return starting || running;
};
