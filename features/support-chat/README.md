# Support chat

The app's own support messenger, drawn in the Rooler look over PostHog Support
(`posthog.conversations`). PostHog keeps the tickets, the messages and the
support team's inbox; PostHog's widget is never rendered (`widgetEnabled: false`,
nothing calls `conversations.show()` / `open()`).

- **Opening.** Help & Feedback › Support and the command palette call
  `openSupportChat()`; the panel pops out of the bottom-right corner, and on a
  phone it is a full-screen sheet that rises from the bottom edge. No launcher
  of its own. In the first seconds after a page load the SDK is still starting:
  the chat opens at once on its loading state ("Send us a message" waits) and
  fills in when the session is there; only when Support is ruled out — or never
  arrives within 10 s — does it toast "unavailable" instead.
- **One corner, one panel.** It shares the right-hand edge with the AI chat and
  the messaging panel: opening one closes the others
  (`widgets/tenant-shell`'s `ExclusiveRightPanels`, through `useSupportChatOpen` /
  `closeSupportChat`), and Riley's launcher tucks away while the chat covers it.
- **Focus and Esc.** Focus moves into the panel when it opens — after the flyout
  menu or the command palette that opened it has let go (`useClaimFocus`) — and
  back to the Support entry (a menu item's menu button) on close. One Esc closes
  one layer: with focus in the panel it closes the panel and nothing under it;
  with a dialog on top, the dialog first; never from under someone typing in a
  page field.
- **Phone.** While the on-screen keyboard is up the sheet keeps to the visual
  viewport, so the composer sits above the keys (`useVisualViewportBox`); the
  header and the composer keep clear of the safe-area insets. A touch keyboard
  has no Shift+Enter, so there Enter breaks the line and the button sends, and an
  existing conversation opens without raising the keyboard.
- **Screens.** Three, in the order they are entered: the home, the full list of
  conversations on it, a conversation on either (`SupportChatView` in
  `model/support-chat-store.ts`). The list and a conversation share one header
  (`SupportScreenHeader`: back, title, ×). Back goes one screen back — a
  conversation remembers where it was opened from (`backTo`), the home or the
  full list, and returns there with that screen's list of conversations at the
  rows it was left on (`useScrollRestore`); the full list returns home.
  Closing the panel forgets all of it: it opens on the home again. A change of
  screen takes the pressed control away with its screen, so the panel takes the
  focus the browser would drop on `<body>` — unless the new screen focuses
  something of its own (the composer).
- **Motion.** One screen to the next is a push: a deeper screen from the right,
  back from the left (`custom` on `AnimatePresence`, so the leaving screen moves
  the same way). With reduced motion the panel and its screens only fade.
- **Home.** A greeting with the × beside it. No title and no team: the chat
  draws no faces, by decision — not placeholders, and not the real `team[]` the
  backend's config carries either. Then the person's conversations (status,
  last message, unread count) with "Send us a message", the reply-time note and
  help articles.
- **The home's card lists what is still going.** A resolved conversation, and
  one nobody — the person or the team — has written in for a week, are left to
  the full list (`isOnHome`, `lib/home-tickets.ts`). The exception is a reply
  the person has not read: the sidebar's badge counts it, so the conversation
  stays where the badge leads, whatever its status or age. "Show all (N)"
  counts every conversation and is offered whenever the card does not show
  them all at a glance — some are left out, or its list scrolls. With nothing
  active the card says so and points there.
- **The home does not scroll; its cards do.** The two cards share what is left
  under the hero, and each list scrolls inside its own card, the heading and
  the foot of the card staying put. The conversations show two rows and half
  of the third before theirs scrolls — a cut row says there is more — and
  "Show all (N)" opens every one of them on the whole panel. The articles take the
  rest and are the first to give way on a short panel (`shrink-999` against 1);
  each card gives down to one row, and a card of one row or a line of text
  keeps its size. Only when even that does not fit — a phone on its side —
  does the page itself scroll, and then the greeting's row stays put, so the ×
  is always in reach.
- **What the team says about itself.** The reply time, the support hours, the
  help articles and the Help Center address are Rooler staff's to keep, on the
  backend: `GET /support/config` (BAC-528), read when the chat is first opened
  and kept five minutes (`useSupportConfig`, `model/support-config.ts`). The
  chat makes no promise of its own: without the config — 404 until staff save
  it once, or a failed request — there is no reply-time line at all, and the
  articles fall back to the docs' own pages. Staff type those values, so they
  are read defensively: text is drawn as text, and an article or address that
  is not an https link is left out.
- **Appearance.** Colour tokens only, no `dark:` overrides: light / dark × blue /
  lime all come from the tokens. Small text is `label-secondary` (the tertiary
  teal is 2.9:1 on white), a ticket's status is the app's dot + label
  (`StatusBadge`), the unread chip is `status-red` under `surface` text (AA in
  both modes), and a code span is a wash of the bubble's own text colour. What
  stays under AA is the house palette's, not this panel's: white on the brand
  blue (4.2:1 light, 3.5:1 dark — the hero's sub line, the customer's bubble,
  "Send us a message") and `text-link` on the surface (4.4:1 / 4.1:1).
- **Following the thread.** It opens on the newest message and stays there as
  replies come in; a reader who has scrolled up is left in place and gets a
  "New message" pill (`useStickToBottom`). Their own message brings them back
  down. A reply that arrives while the thread is open is read out to a screen
  reader (a status line) — the history that was already there is not.
- **Thread.** Messages grouped by author with day dividers; a support reply's
  TipTap `rich_content` is drawn as React (https / mailto links only), plain
  `content` otherwise; internal notes (`is_private`) are dropped. That
  `content` is the reply's Markdown fallback, and a ticket's `last_message` is
  the same text — so the list's preview line and the screen reader's
  announcement read it as plain text (`plainTextOf`, as PostHog's own widget
  strips it): words, not `**` and backticks. Only what is unmistakably
  formatting goes; a customer's `2*3*4` or `snake_case` stays as typed.
  Replies are optimistic. The SDK's `sendMessage` writes to its _current_
  ticket, so `sendSupportMessage` makes the ticket current first
  (`getMessages(id)`).
- **Files.** PostHog's `sendMessage` takes text only, so a file is uploaded to
  the backend as it is picked — the paperclip, or pasted straight in
  (`POST /support/attachments`, one file per request; five files of 25 MB a
  message, the reports service's types; `useSupportAttachments` over the shared
  `useFileUpload`) — and travels as a line at the end of the message,
  `📎 name (size): https://…` (`model/support-attachments.ts`). The support
  agent, who is not logged in to Rooler, opens that link from the PostHog inbox
  (it lives 90 days); the chat reads the same lines back into file chips, and
  the conversation list shows the text, never the link. A message may be files
  alone. An upload that fails leaves the list with the backend's own sentence.
- **Data.** TanStack Query, keyed by the browser's support session id
  (`api/query-keys.ts`, listed in `SELECTION_INDEPENDENT_KEY_PREFIXES`). The id
  is read when the SDK reports itself available — a tick after its
  `$conversations_loaded` event, which it captures a step too early to read on
  (`onSupportChatReady`); read in that instant, the sidebar's badge and a chat
  opened in the page's first seconds never got a session. Opening
  a thread with unread replies marks it read. A refresh that fails keeps what
  is on screen — the error state is for a first load with nothing to show
  (after a 429 it says "busy" and offers no Retry: the next poll asks again).
- **News.** PostHog's widget API has no push, so the open thread polls every
  5 s and the list of conversations every 15 s while the panel is open (30 s
  after a 429); closed, the sidebar's badge asks every 30 s — half the pace
  PostHog's own widget keeps while closed — and when the tab comes back into
  view, never from a hidden tab. The backend relays the team's
  replies as realtime events — `support.message_received` and
  `support.ticket_status_changed` on `notifications:user-{id}`
  (`realtime/`, mounted with the panel, so the badge moves while the chat is
  closed too). An event carries no content: the chat reads the list and that
  thread again. Push does not replace polling, it slows it — to 30 s / 60 s
  (the badge: 5 min), and only once an event has actually arrived in this page
  and the socket is up (`supportPollInterval`): the chain behind the events (a
  PostHog workflow, the backend's webhook and its secret) is set up per
  environment, and the frontend cannot see whether it is.
- **Errors.** "Unavailable" (no key, bundle blocked, Support off) and 429 are
  expected: breadcrumbs, marked reported so the caches don't raise events; a
  toast says what happened. Every SDK call lives in `shared/lib/posthog.ts`.

- **Tests.** The suite runs in Node with no DOM, as everywhere in the app: the
  screens are rendered with `react-dom/server` over mocked data hooks (their
  states — loading, empty, failed, busy, stale), the hooks are read with one
  server render and their mutation driven from there, and what would need a DOM
  event is a pure rule tested on its own (`isSendKey`, `countRepliesAfter`,
  `groupMessages`). Scrolling, focus, Esc and the phone keyboard are not covered
  here — they need a browser.

Help & Feedback › Report Bug is not part of this chat: a report goes to the
reports service only (`POST /user-reports`), and no longer opens a ticket here
(BAC-528). When the team answers one, staff link the report to a Support
ticket on their side and the reply arrives as a conversation.
