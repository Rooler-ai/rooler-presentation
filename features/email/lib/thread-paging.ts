/**
 * Cursor paging for `GET /email/threads/`.
 *
 * The endpoint pages by `filter[page_token]` — a Nylas cursor handed back as
 * `next_cursor` — not by the numeric `page` param that also sits on it. The
 * numeric page is not what the provider walks; the cursor is. Page 1 is the
 * request with no token at all.
 */
export const FIRST_EMAIL_PAGE: string | undefined = undefined;

/**
 * The cursor for the page after `page`, or `undefined` when there is none.
 *
 * Two shapes of "no more" have to be recognised, not one. An empty page is the
 * obvious end. The other is a cursor the server hands back **unchanged**: some
 * providers repeat the last token instead of nulling it, and taking it at face
 * value would request the same page forever with the sentinel still in view.
 * The chat widget learned this the hard way; the rule is lifted from there.
 */
export function nextEmailThreadsPageParam(
  page: { threads: readonly unknown[]; next_cursor: string | null },
  currentCursor: string | undefined,
): string | undefined {
  const next = page.next_cursor ?? undefined;
  if (!next) return undefined;
  if (page.threads.length === 0) return undefined;
  if (next === currentCursor) return undefined;
  return next;
}
