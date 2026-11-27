/**
 * The full-page AI chat: `/{org}/assistant?company=…&c=<uuid>` — the open
 * conversation in `?c=`, a search param rather than a path segment so
 * switching threads is a History API write (no RSC round trip) — see
 * `useUrlParam({ native: true })`, which also keeps `?company=`.
 */
export const ASSISTANT_CONVERSATION_PARAM = "c";

/** True on the full-page chat itself — the side panel stays out of the way there. */
export const isAssistantPagePath = (pathname: string | null) =>
  pathname !== null && /^\/[^/]+\/assistant(\/|$)/.test(pathname);
