import { create } from "zustand";

import {
  isSupportChatAvailable,
  isSupportChatStarting,
  reportSupportUnavailable,
  SUPPORT_CHAT_UNAVAILABLE_MESSAGE,
} from "@/shared/lib/posthog";
import { showErrorToast } from "@/shared/ui/toast-helpers";

/**
 * The two screens a conversation is opened from: the home, whose card lists
 * the conversations, and `conversations` — the same list on the whole panel
 * ("Show all" on the home). `scrollTop` is where that list is put when the
 * screen is drawn.
 */
export type SupportChatListView =
  { kind: "home"; scrollTop: number } | { kind: "conversations"; scrollTop: number };

/**
 * `ticketId: null` is a conversation not started yet — the first message
 * creates it. `backTo` is the screen it was opened from, where its back arrow
 * returns.
 */
export type SupportChatView =
  SupportChatListView | { kind: "thread"; ticketId: string | null; backTo: SupportChatListView };

const HOME: SupportChatListView = { kind: "home", scrollTop: 0 };

interface SupportChatState {
  open: boolean;
  view: SupportChatView;
  /** What had focus when the chat opened — focus goes back there on close. */
  returnFocusTo: HTMLElement | null;
  close: () => void;
  /** Close without sending focus back — for a panel that opens in its place. */
  yieldTo: () => void;
  /** Every conversation, from the top of the list. */
  showConversations: () => void;
  /**
   * Open a conversation (`null`: a new one). `listScrollTop` is how far down the
   * list it was opened from stood — `back` puts it there again.
   */
  showThread: (ticketId: string | null, listScrollTop?: number) => void;
  /** One screen back: a conversation → where it was opened from, the full list → home. */
  back: () => void;
}

/** Client-only UI state: is the panel up, and which screen. The data is in TanStack Query. */
export const useSupportChatStore = create<SupportChatState>((set, get) => ({
  open: false,
  view: HOME,
  returnFocusTo: null,
  close: () => {
    const target = get().returnFocusTo;
    set({ open: false, returnFocusTo: null });
    // After the panel leaves the tree, or the browser drops the focus on <body>.
    if (target?.isConnected) requestAnimationFrame(() => target.focus());
  },
  yieldTo: () => set({ open: false, returnFocusTo: null }),
  showConversations: () => set({ view: { kind: "conversations", scrollTop: 0 } }),
  showThread: (ticketId, listScrollTop = 0) =>
    set(({ view }) => ({
      view: {
        kind: "thread",
        ticketId,
        backTo:
          // A first message moving onto the ticket it created keeps its way back.
          view.kind === "thread" ? view.backTo : { kind: view.kind, scrollTop: listScrollTop },
      },
    })),
  back: () => set(({ view }) => ({ view: view.kind === "thread" ? view.backTo : HOME })),
}));

/** How long a chat opened while Support was still starting waits for it before giving up. */
const SUPPORT_START_TIMEOUT_MS = 10_000;

const sayUnavailable = () => {
  reportSupportUnavailable();
  showErrorToast(SUPPORT_CHAT_UNAVAILABLE_MESSAGE);
};

/**
 * Open the support chat on its home screen — what Help & Feedback › Support
 * and the command palette call. A second call while it is open leaves it as is.
 *
 * When Support can't be reached (no key in local dev, the conversations bundle
 * blocked, Support off in the project) it says so in a toast and reports the
 * reason once, instead of opening an empty panel. In the first seconds after a
 * page load it is merely not there *yet*: the chat opens at once on its loading
 * state and fills in when the SDK is up — only if that never happens does it
 * close again with the same toast.
 */
export function openSupportChat(): void {
  if (useSupportChatStore.getState().open) return;
  const available = isSupportChatAvailable();
  if (!available && !isSupportChatStarting()) {
    sayUnavailable();
    return;
  }
  useSupportChatStore.setState({
    open: true,
    view: HOME,
    returnFocusTo: typeof document === "undefined" ? null : returnTargetOf(document.activeElement),
  });
  if (available) return;
  setTimeout(() => {
    if (isSupportChatAvailable() || !useSupportChatStore.getState().open) return;
    useSupportChatStore.getState().close();
    sayUnavailable();
  }, SUPPORT_START_TIMEOUT_MS);
}

/**
 * Where focus goes back to when the chat closes: what was clicked — or, for an
 * item of a flyout menu (gone by then), the button that opened the menu, which
 * the menu names in `aria-labelledby`.
 */
function returnTargetOf(active: Element | null): HTMLElement | null {
  if (!(active instanceof HTMLElement)) return null;
  const triggerId = active.closest('[role="menu"]')?.getAttribute("aria-labelledby");
  return (triggerId ? document.getElementById(triggerId) : null) ?? active;
}

/**
 * Called once whatever opened the chat has closed and let focus come to rest
 * (`useClaimFocus`): when the remembered opener is gone — an item of the
 * command palette — that resting place is the one to return to.
 */
export function rememberReturnFocus(restedOn: HTMLElement): void {
  if (useSupportChatStore.getState().returnFocusTo?.isConnected) return;
  useSupportChatStore.setState({ returnFocusTo: restedOn });
}

/** Whether the chat is up — for whatever shares its corner of the screen. */
export const useSupportChatOpen = (): boolean => useSupportChatStore((s) => s.open);

/**
 * Close the chat because another panel is taking its place (the AI chat, the
 * messaging panel): focus stays with that panel instead of going back to the
 * Support entry.
 */
export function closeSupportChat(): void {
  useSupportChatStore.getState().yieldTo();
}
