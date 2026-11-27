/**
 * Link guarding for a message mail security calls malicious
 * (docs/guides/cyber_sec/mail-security-frontend.md §1): every `<a href>` in
 * the rendered body loses its navigation attributes, so neither a click, a
 * middle-click nor "open in new tab" leaves the app; the renderer opens the
 * kept URL only after a confirm. Pure — the renderer applies it per anchor.
 */

/** Attributes that make an anchor navigate (or ping) on their own. */
const NAVIGATION_ATTRIBUTES = new Set(["href", "target", "rel", "ping", "download", "xlink:href"]);

/** Schemes the confirm may open; anything else (`cid:`, `#…`, relative) is shown inert. */
const OPENABLE_SCHEMES = new Set(["http:", "https:", "mailto:", "tel:"]);

export type GuardedLink = {
  /** The absolute URL to open after the confirm; `null` when it is not one the app should open. */
  url: string | null;
  /** The anchor's remaining attributes, without anything that navigates. */
  attribs: Record<string, string>;
};

/** `null` for an anchor with no `href` — nothing to guard. */
export function guardLinkAttribs(attribs: Record<string, string>): GuardedLink | null {
  const href = attribs.href?.trim();
  if (!href) return null;
  const rest: Record<string, string> = {};
  for (const [name, value] of Object.entries(attribs)) {
    if (!NAVIGATION_ATTRIBUTES.has(name.toLowerCase())) rest[name] = value;
  }
  return { url: openableUrl(href), attribs: rest };
}

function openableUrl(href: string): string | null {
  try {
    const url = new URL(href);
    return OPENABLE_SCHEMES.has(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}
