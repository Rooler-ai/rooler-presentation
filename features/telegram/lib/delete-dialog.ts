/**
 * Whether the UI may offer "Delete chat".
 *
 * The API has no delete-dialog route yet — everything under
 * `/telegram/messaging/*` deletes messages by id and leaves the conversation in
 * place (BAC-337). The rest of the flow — context-menu item, confirmation,
 * store update — is built; only this flag and the call below stand between it
 * and working.
 */
export const TELEGRAM_DIALOG_DELETE_ENABLED = false;

export interface DeleteTelegramDialogArgs {
  session_uuid: string;
  chat_id: number;
  /** Delete for the other side too, where Telegram allows it. */
  revoke?: boolean;
}

/**
 * Delete a Telegram conversation.
 *
 * When BAC-337 ships this becomes:
 *
 * ```ts
 * await telegramMessagingDeleteDialog({ chat_id, revoke }, { session_uuid });
 * removeDialogFromCache(chat_id);
 * void queryClient.invalidateQueries({ queryKey: telegramKeys.all(scopeKey) });
 * ```
 *
 * `removeDialogFromCache` and the flag above are the only other pieces — the caller
 * already handles the error and the success toast.
 */
export async function deleteTelegramDialog(_args: DeleteTelegramDialogArgs): Promise<void> {
  // A throw, not a silent no-op: if the flag is ever flipped before the
  // endpoint lands, the failure is loud rather than a chat that seems deleted
  // and comes back on the next refetch.
  throw new Error("Deleting a Telegram chat is not supported by the API yet (BAC-337).");
}
