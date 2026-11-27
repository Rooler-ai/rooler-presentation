# Chat widget

Cross-feature chat UI (Telegram + Email + App chat). Composes `@/features/telegram`,
`@/entities/email` (+ `@/features/email`) and `@/features/app-chat`. Import from `@/widgets/chat` only.

> **TL;DR:** 2 surfaces, 1 shared data layer (TanStack Query cache + a couple of UI stores), 2 parallel UI stacks.

---

## Two surfaces (where chat actually appears)

```
1) LIVE-BOARD CELL  (inline, per table row)        2) GLOBAL PANEL  (slide-out sidebar)
   features/live-board/ui/live-board-table.tsx        widgets/tenant-shell/ui/tenant-shell.tsx
     └─ LiveBoardDispatchChatCell                        └─ ChatInterface
          └─ <ChatComponent driverIds>                        └─ ChatPanelTabs   (tabbed view)
              (Telegram only, one driver's chat)                    ├─ TelegramSection ─────────┐
                                                                    ├─ EmailSection ────────────┤
                                                                    ├─ AppChatSection (in-app)  │
                                                                    └─ <MessagingView>  (Telegram AND Email)
```

- **Live-board cell** — [live-board-dispatch-chat-cell](../live-board-dispatch-chat-cell/live-board-dispatch-chat-cell.tsx):
  a small per-row Telegram chat opened from the dispatch board, scoped to a driver via `driverIds`.
  Renders [`ChatComponent`](ui/chat-component.tsx). **Telegram only.**
- **Global panel** — [chat-interface.tsx](ui/chat-interface.tsx): a tenant-wide slide-out sidebar
  (mounted in `tenant-shell`). Renders `ChatPanelTabs` (the split `ChatPanel` layout was removed
  2026-08-19); the Telegram / Email sections eventually render [`MessagingView`](ui/messaging-view.tsx).
  **Telegram + Email + App chat** — the App chat tab is
  [`AppChatSection`](ui/app-chat-section.tsx) over `@/features/app-chat` (in-app channels between
  company users: rail, thread, new chat), its own stack, not `MessagingView`.

`ChatComponent` (live-board) and `MessagingView` (panel) are **two separate implementations of
"a chat view"** — see [Gotchas](#gotchas).

## Data layer — shared by both surfaces

The UI is duplicated, but the **data is shared**. Server state lives in the TanStack Query
cache (keys from `telegramKeys` / `emailKeys`); only the state that is genuinely local —
a wizard step, an open composer — is still a Zustand store. Open either surface and you
read/write the same data:

| Data                                             | Where it lives                                                                                                            |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Telegram sessions / active session / connected   | query cache, `telegramKeys.sessions()` (`features/telegram/model/telegram-sessions.ts`)                                   |
| Telegram terms consent                           | `telegram_terms_accepted` on the user's settings row, read through `features/telegram/model/telegram-terms.ts`            |
| Telegram connect flow (stage, phone, phone hash) | `telegram-auth-flow.store` — UI state, not persisted                                                                      |
| Telegram dialog (chat) list, unread counts       | query cache, `telegramKeys.dialogs(...)`                                                                                  |
| Telegram chat ↔ driver/load links                | query cache, `entities/telegram-attribute`                                                                                |
| Telegram messages per chat                       | query cache, `telegramKeys.chatHistory(...)` — one paginated entry per chat (`features/telegram/model/messages-cache.ts`) |
| Email grants (connected mailboxes)               | query cache, `entities/email`                                                                                             |
| Email threads                                    | `useEmailThreadsStore` (`entities/email`)                                                                                 |
| App chat channels / messages                     | query cache, `@/features/app-chat` (`useChannelsQuery`, `useChannelMessagesQuery`)                                        |

Consume via the feature hooks, e.g. `useTelegramChatMessages(chatId)`, `useSendMessage()`,
`useActiveTelegramSession()`, `useTelegramDialogsUnreadCount()` from `@/features/telegram`;
`useEmailThreadsStore` from `@/entities/email`.

## Routing = URL (ADR 0004)

The panel is URL-driven via [`useChatUrlParams`](hooks/use-chat-url-params.ts):

- `chat_id` → open Telegram dialog
- `thread_id` + `grant_uuid` → open email thread
- `app_channel` → open an App chat channel
- `app_new_chat=1` / `email_new=1` / `telegram_new=1` → the "new chat" view of that tab

Selecting a chat updates the URL; rendering the section with that id loads its messages.

## Message flow (simplified)

```
open dialog → URL(chat_id) → useTelegramChatMessages(chatId)  [infinite query → API]
            → { messages, hasMore, loadOlder } → render rows
            → loadOlder() → one more page of older history, same cache entry
            → new messages: realtime `telegram_message` only — the handler runs
              `pullNewMessagesIntoCache` (min_id → prepend) for the open chat
dialog list → realtime `telegram_message` patches the cached list in place
              (unread, last-message date, ordering) — no timer since BAC-402
email list  → threads store; still refreshed on a 15s timer while the panel is
              open, because `message_created` is not confirmed arriving (BAC-405)
email thread→ useEmailThreadMessages reloads when the thread's dates move in the store
send        → sendMessage(...) / emailMessagesClient.sendMessage(...)  [mutation/client → API]
            → the sent row is patched into the cached pages (Telegram)
              or reloadEmailMessages() (Email) → list re-renders
```

## Telegram vs Email

|           | Telegram                              | Email                                                                                     |
| --------- | ------------------------------------- | ----------------------------------------------------------------------------------------- |
| Unit      | dialog (`chat_id`)                    | thread (`thread_id` + `grant_uuid`)                                                       |
| Specifics | @mentions, 48h edit window, pin/unpin | To/Cc/Bcc recipients, HTML body, attachments                                              |
| Loading   | `useTelegramChatMessages(chatId)`     | `emailMessagesClient` via [`useEmailThreadMessages`](hooks/use-email-thread-messages.tsx) |

`MessagingView` unifies both behind the `GenericMessage` type (see [model/generic-message.ts](model/generic-message.ts))
with `isEmailMode ? … : …` branches.

## Directory map

**Live-board stack** (`ChatComponent`)

- [ui/chat-component.tsx](ui/chat-component.tsx) — orchestrator (Telegram chat for the live-board cell)
- [ui/message-item.tsx](ui/message-item.tsx) — one message row + context menu
- [ui/message-composer.tsx](ui/message-composer.tsx) — input (editor, mentions, attachments, send)
- [ui/media-display.tsx](ui/media-display.tsx) — Telegram media renderer
- [ui/chat-header.tsx](ui/chat-header.tsx), [ui/chat-search-bar.tsx](ui/chat-search-bar.tsx), [ui/pinned-message-bar.tsx](ui/pinned-message-bar.tsx), [ui/floating-email-bridge.tsx](ui/floating-email-bridge.tsx)
- hooks: [use-chat-search](hooks/use-chat-search.ts), [use-message-selection](hooks/use-message-selection.ts), [use-media-download](hooks/use-media-download.tsx), [use-message-editing](hooks/use-message-editing.tsx), [use-message-actions](hooks/use-message-actions.tsx)

**Panel stack** (`MessagingView`)

- [ui/chat-interface.tsx](ui/chat-interface.tsx), [ui/chat-panel-tabs.tsx](ui/chat-panel-tabs.tsx) — sidebar shell + layout; [ui/chat-sidebar.tsx](ui/chat-sidebar.tsx) — `ChatSidebarProvider` / `useChatSidebar` (open state, mounted in `tenant-shell`)
- [ui/telegram-section.tsx](ui/telegram-section.tsx) (+ [ui/telegram-dialog-row.tsx](ui/telegram-dialog-row.tsx)), [ui/email-section.tsx](ui/email-section.tsx) (+ [ui/email-thread-row.tsx](ui/email-thread-row.tsx)) — per-channel list wrappers + one list-item row each
- [ui/messaging-view.tsx](ui/messaging-view.tsx) — generic message list orchestrator; [ui/messaging-message-row.tsx](ui/messaging-message-row.tsx) — one Telegram/Email message row
- [ui/messaging-composer.tsx](ui/messaging-composer.tsx) — generic composer (Telegram + Email send)
- [ui/telegram-media-display.tsx](ui/telegram-media-display.tsx), [ui/email-media-attachment.tsx](ui/email-media-attachment.tsx), [ui/email-message-details.tsx](ui/email-message-details.tsx), [ui/email-attachments-list.tsx](ui/email-attachments-list.tsx), [ui/email-recipients-editor.tsx](ui/email-recipients-editor.tsx)
- [ui/email-new-chat.tsx](ui/email-new-chat.tsx), [ui/telegram-new-contact.tsx](ui/telegram-new-contact.tsx) — the "new chat" views
- hook: [use-email-thread-messages](hooks/use-email-thread-messages.tsx)
- dialog/format helpers: [lib/telegram-dialog-format.tsx](lib/telegram-dialog-format.tsx)

**App chat stack** (`AppChatSection`)

- [ui/app-chat-section.tsx](ui/app-chat-section.tsx) — channel rail ([ui/app-chat-channel-row.tsx](ui/app-chat-channel-row.tsx)) or the open [ui/app-chat-thread.tsx](ui/app-chat-thread.tsx); [ui/app-chat-new-chat.tsx](ui/app-chat-new-chat.tsx), [ui/app-chat-message-menu.tsx](ui/app-chat-message-menu.tsx), [ui/app-chat-attachment.tsx](ui/app-chat-attachment.tsx), [ui/app-chat-pending-upload.tsx](ui/app-chat-pending-upload.tsx)

> **Note:** there is a _third_ surface not in this widget — [features/email/ui/email-component.tsx](../../features/email/ui/email-component.tsx),
> the live-board **email** cell (twin of `ChatComponent`). It's already on TanStack Query and was decomposed alongside this work
> (`EmailComposer`, `EmailMessageRow`). It lives in `features/email`, so it can't import these `widgets/chat` primitives (feature→widget is forbidden).

**Shared**

- [ui/custom-audio-player.tsx](ui/custom-audio-player.tsx) — used by both media renderers
- [lib/notify.tsx](lib/notify.tsx) — chat toast helper (`notifyChat`)
- [lib/telegram-format.ts](lib/telegram-format.ts) — `isWithinTelegramEditWindow`, `convertEditorHtmlToTelegram`
- [lib/message-format.tsx](lib/message-format.tsx) — sender name / avatar initials / date / file icon
- [model/](model/) — `Message` (live-board), `GenericMessage` (panel); `EmailRecipients` lives in [ui/email-recipients-editor.tsx](ui/email-recipients-editor.tsx)

## Gotchas

- **Two parallel stacks render the same Telegram chat.** The live-board stack
  (`MessageItem` / `MessageComposer` / `MediaDisplay`) and the panel stack
  (`MessagingView` row / `MessagingComposer` / `TelegramMediaDisplay`) are near-duplicates.
  They share the data stores but not the UI. If you change Telegram message rendering,
  check whether both stacks need the change.
- **`GenericMessage` + `isEmailMode` branches** in `MessagingView`/`MessagingComposer` —
  Telegram and Email are squeezed into one shape; most functions fork on `isEmailMode`.
- **Email is still hand-managed.** Telegram is on the query cache, but email threads live in a
  Zustand store and thread messages in `useEmailThreadMessages` local state, so loading flags,
  post-send reloads (`reloadEmailMessages`) and the Telegram `mediaUrls` map are managed by hand.
