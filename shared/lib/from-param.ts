/**
 * The `?from=` back-link contract of detail pages: the origin URL the back
 * arrow returns to, filters and sort included. ONE validation point — pages
 * must not hand-roll the guard, and builders must not write unbounded values.
 */

/**
 * Origins longer than this are dropped rather than encoded: list filters are
 * JSON-in-URL and a load → truck → driver chain would otherwise nest `from`
 * inside `from` geometrically, tripping proxy/logger URL limits (~2KB).
 */
const FROM_MAX_LENGTH = 1500;

/** A base that no real `from` can name: a value that resolves off it left the app. */
const FROM_BASE = "http://from.invalid";

/** Backslashes and control characters (tab, newline…): browsers rewrite or drop them while parsing a URL. */
const hasUnsafeCharacter = (value: string): boolean => {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f || code === 0x5c) return true;
  }
  return false;
};

/**
 * A `from` value is only ever a same-app path. `//host` is a protocol-relative
 * URL and navigates off-site; so does `/\host` (a browser reads the backslash
 * as a slash) and `/<tab>/host` (it drops the tab). Those shapes are what turn
 * this parameter into an open redirect, so a value must start with one `/`,
 * hold no backslash or control character, and still resolve to the same origin.
 */
export function sanitizeFromParam(raw: string | null | undefined): string | null {
  if (!raw || !/^\/(?![/\\])/.test(raw) || hasUnsafeCharacter(raw)) return null;
  try {
    return new URL(raw, FROM_BASE).origin === FROM_BASE ? raw : null;
  } catch {
    return null;
  }
}

/**
 * Compose the origin for a `?from=` link: current pathname + query, with any
 * `from` the origin itself carries stripped (the back arrow returns ONE hop;
 * nesting the whole chain only grows the URL), capped at
 * {@link FROM_MAX_LENGTH}. Null = omit the parameter and let the target's
 * back arrow fall to its default list.
 *
 * `keepOriginFrom` keeps the origin's own `from`, so after returning there
 * its back arrow still works — the load page → its Routing page hop, where
 * the load page's back would otherwise fall to `/loads` instead of the board
 * the load was opened from. Only for a target that never builds a `from` link
 * itself, so the chain stops at two. If keeping it would pass the cap, the
 * origin's `from` is dropped as usual.
 */
export function buildFromParam(
  pathname: string,
  searchParams: URLSearchParams | string | null,
  { keepOriginFrom = false }: { keepOriginFrom?: boolean } = {},
): string | null {
  const params = new URLSearchParams(
    typeof searchParams === "string" ? searchParams : (searchParams?.toString() ?? ""),
  );
  const compose = () => {
    const query = params.toString();
    return `${pathname}${query ? `?${query}` : ""}`;
  };
  if (keepOriginFrom) {
    const withFrom = compose();
    if (withFrom.length <= FROM_MAX_LENGTH) return withFrom;
  }
  params.delete("from");
  const origin = compose();
  if (origin.length > FROM_MAX_LENGTH) return null;
  return origin;
}
