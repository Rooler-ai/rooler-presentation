/**
 * Several URL writers in one handler ("Clear": reset the kind, the flag and the
 * filters) each build the next address from the query string of the last render
 * — the same one — so the last `router.replace` wins and the others' changes are
 * lost. A writer therefore starts from {@link queryForWrite} and reports what it
 * wrote with {@link noteUrlWrite}: within one tick the next writer builds on it.
 * The note expires with the tick; after that the render's query is the truth
 * again (the navigation has been issued and the hooks re-render with it).
 */
let pending: { pathname: string; query: string } | null = null;

/** The query string a writer on `pathname` must build on: an earlier write of this tick, else the render's. */
export function queryForWrite(pathname: string, renderQuery: string): string {
  return pending && pending.pathname === pathname ? pending.query : renderQuery;
}

/** Records the address a writer has just sent to the router (or to `window.history`). */
export function noteUrlWrite(href: string): void {
  const [pathname = "", query = ""] = href.split("?");
  const note = { pathname, query };
  pending = note;
  setTimeout(() => {
    if (pending === note) pending = null;
  }, 0);
}
