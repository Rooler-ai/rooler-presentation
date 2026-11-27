/**
 * Notifications widget — Novu Inbox + unread bell.
 * Import from `@/widgets/notifications` only; avoid deep imports.
 * Do NOT re-export `./hooks` here — they import `@novu/react` at module
 * scope and would pull the Novu bundle into every consumer of this barrel,
 * defeating the lazy `NotificationsComponent` wrapper.
 */
export { default, default as NotificationsComponent } from "./ui";
