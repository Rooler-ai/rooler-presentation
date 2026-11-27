/**
 * Binder officer-view TanStack Query key factory — public contract of the
 * feature. No scopeKey scoping: the page is unauthenticated and keyed by the
 * sticker's code, then by the view token the scan opened.
 */
export const binderPublicKeys = {
  all: ["binder-public"] as const,
  scan: (code: string) => [...binderPublicKeys.all, "scan", code] as const,
  view: (viewToken: string) => [...binderPublicKeys.all, "view", viewToken] as const,
};
