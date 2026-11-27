/**
 * The document an HTML announcement runs in. It is loaded into a sandboxed
 * iframe WITHOUT `allow-same-origin`, so the author's markup and scripts get an
 * origin of their own: no cookies, no session, no way into the app's page.
 * The only road out is the three messages below — the frame never navigates
 * itself or opens a window: every link in it is handed to the app, which checks
 * the address before going anywhere.
 *
 * The backend sanitizes the HTML on save (no scripts, frames, forms, `on*`) but
 * leaves CSS alone, so a style could still pull in outside resources. The
 * document therefore carries its own Content-Security-Policy: nothing loads
 * but https images, media and fonts and inline styles, and the only script
 * that runs is the bridge below, by a nonce made for this one render.
 *
 * What the author's HTML may use:
 *   - the app's colours as CSS variables (`--label`, `--label-secondary`,
 *     `--surface`, `--surface-secondary`, `--line`, `--primary`,
 *     `--primary-foreground`, `--link`) — they follow the light / dark and brand themes;
 *   - `data-action="close"` on any element: closes the announcement;
 *   - `data-action="open"` with `href` (or `data-href`): opens that page of the
 *     app (`/loads`) or an outside URL, and counts as "followed"; a plain
 *     `<a href>` does the same;
 *   - the same from script: `rooler.close()`, `rooler.open("/loads")`.
 */

export const FRAME_MESSAGE_SOURCE = "rooler-announcement";

export type FrameMessage =
  | {
      type: "height";
      height: number;
      /** Only from a frame that fits its content. */ width?: number;
    }
  | { type: "action"; action: "close" }
  | { type: "action"; action: "open"; href: string; external: boolean };

/** The app's tokens the frame receives, read off the page at render time. */
export const FRAME_TOKENS = [
  "--label",
  "--label-secondary",
  "--label-tertiary",
  "--surface",
  "--surface-secondary",
  "--line",
  "--primary",
  "--primary-foreground",
  "--link",
] as const;

/**
 * A backslash or a control character anywhere in an address: a browser folds
 * `/\\host` and `/<tab>/host` into `//host`, another site.
 */
const hasUnsafeCharacter = (href: string): boolean =>
  [...href].some((char) => {
    const code = char.charCodeAt(0);
    return char === "\\" || code < 0x20 || code === 0x7f;
  });

/**
 * Where an "open" may lead, or `null`. The address is parsed the way the
 * browser would parse it, against the app's own origin, and judged by the
 * result — never by how the string begins:
 *   - a path of ours (`/loads?x=1`) → that path, to be opened inside the app;
 *   - an `https://` address on another origin → that address, for a new tab;
 *   - anything else (`javascript:`, `data:`, `http:`, `//host`, `/\\host`, a
 *     relative `loads`) → nothing.
 */
export const resolveOpenTarget = (
  rawHref: string,
  appOrigin: string,
): { href: string; external: boolean } | null => {
  const href = rawHref.trim();
  if (!href || hasUnsafeCharacter(rawHref)) return null;
  let url: URL;
  try {
    url = new URL(href, appOrigin);
  } catch {
    // Not an address at all.
    return null;
  }
  if (url.origin === appOrigin) {
    // Ours only when it was written as a path: `loads` or `?x` would resolve
    // against whatever page the app happens to be on.
    return href.startsWith("/")
      ? { href: `${url.pathname}${url.search}${url.hash}`, external: false }
      : null;
  }
  // Outside only when written out as `https://…` — `//host` is not a way to name it.
  return url.protocol === "https:" && /^https:\/\//i.test(href)
    ? { href: url.href, external: true }
    : null;
};

/**
 * A message from the frame, checked field by field — the sender is the
 * author's markup. `appOrigin` is the app's own origin (`location.origin`).
 */
export const parseFrameMessage = (
  data: unknown,
  frameId: string,
  appOrigin: string,
): FrameMessage | null => {
  if (typeof data !== "object" || data === null) return null;
  const message = data as Record<string, unknown>;
  if (message.source !== FRAME_MESSAGE_SOURCE || message.id !== frameId) return null;
  if (message.type === "height") {
    const height = Number(message.height);
    if (!Number.isFinite(height) || height <= 0) return null;
    const width = Number(message.width);
    return Number.isFinite(width) && width > 0
      ? { type: "height", height, width }
      : { type: "height", height };
  }
  if (message.type !== "action") return null;
  if (message.action === "close") return { type: "action", action: "close" };
  if (message.action === "open" && typeof message.href === "string") {
    const target = resolveOpenTarget(message.href, appOrigin);
    return target ? { type: "action", action: "open", ...target } : null;
  }
  return null;
};

const BRIDGE = (frameId: string, fitContent: boolean) => `
(function () {
  var post = function (message) {
    message.source = ${JSON.stringify(FRAME_MESSAGE_SOURCE)};
    message.id = ${JSON.stringify(frameId)};
    parent.postMessage(message, "*");
  };
  var report = function () {
    var size = { type: "height", height: Math.ceil(document.documentElement.getBoundingClientRect().height) };
    if (${fitContent ? "true" : "false"}) size.width = Math.ceil(document.body.getBoundingClientRect().width);
    post(size);
  };
  // The observer follows later changes (an image loading, a font). It cannot
  // be the only source: a browser pauses rendering work in a cross-origin frame
  // that has no visible area yet — and this frame has none until its height is
  // known. So the height is also measured right now and on plain timers, which
  // are not paused.
  new ResizeObserver(report).observe(document.documentElement);
  window.addEventListener("load", report);
  report();
  [50, 250, 1000].forEach(function (ms) { setTimeout(report, ms); });
  document.addEventListener("click", function (event) {
    var target = event.target && event.target.closest ? event.target : null;
    if (!target) return;
    var el = target.closest("[data-action]");
    // A plain link counts as "open" too: the frame itself goes nowhere.
    var link = el ? null : target.closest("a[href]");
    if (!el && !link) return;
    event.preventDefault();
    var action = el ? el.getAttribute("data-action") : "open";
    var source = el || link;
    if (action === "close") post({ type: "action", action: "close" });
    if (action === "open") post({ type: "action", action: "open", href: source.getAttribute("href") || source.getAttribute("data-href") || "" });
  });
  window.rooler = {
    close: function () { post({ type: "action", action: "close" }); },
    open: function (href) { post({ type: "action", action: "open", href: String(href || "") }); },
  };
})();`;

/**
 * The frame's whole document: the app's tokens and a quiet base style, the
 * author's HTML, and the bridge that reports the content's height and its actions.
 */
/** What the frame's document may load: inline styles, https images / media / fonts, the one nonce'd script. */
export const frameContentSecurityPolicy = (nonce: string): string =>
  [
    "default-src 'none'",
    "img-src https: data:",
    "media-src https:",
    "font-src https:",
    "style-src 'unsafe-inline'",
    `script-src 'nonce-${nonce}'`,
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");

export const buildFrameDocument = (
  html: string,
  frameId: string,
  tokens: Readonly<Record<string, string>>,
  /** Fresh per render: lets the bridge run and nothing else. */
  nonce: string,
  /**
   * The app's theme. The frame has to declare the same colour scheme as the
   * page around it: a browser paints an opaque white canvas under a frame
   * whose scheme differs from its parent's, and the container would show white
   * in the dark theme.
   */
  colorScheme: "light" | "dark" = "light",
  /**
   * `true` = the container takes its width from the content (the modal): the
   * body shrinks to what it holds, and the bridge reports that width next to
   * the height. `false` = the container has a width of its own and the content
   * fills it (the banner, the corner slide).
   */
  fitContent = false,
): string => {
  const vars = Object.entries(tokens)
    .map(([name, value]) => `${name}:${value};`)
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${frameContentSecurityPolicy(nonce)}"><style>
:root{color-scheme:${colorScheme};${vars}}
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;padding:0;background:transparent}${
    // Shrink-to-fit: the body is as wide as its content asks, up to the frame.
    // (`line-height:0` on the root keeps the inline box from adding a gap under it.)
    fitContent
      ? "html{line-height:0}body{display:inline-block;vertical-align:top;max-width:100%}"
      : ""
  }
body{font:14px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--label);-webkit-font-smoothing:antialiased}
img,video{max-width:100%;height:auto;display:block}
a{color:var(--link,var(--primary))}
[data-action]{cursor:pointer}
</style></head><body>${html}<script nonce="${nonce}">${BRIDGE(frameId, fitContent)}</script></body></html>`;
};
