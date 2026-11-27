/**
 * How the AI chat is shown, picked from the view menu in its header and
 * remembered per browser: docked at the right edge (`sidebar`, pushes the page),
 * a small window in the bottom-right corner (`floating`, over the page), or the
 * full page (`fullscreen`, `/{org}/assistant`). A phone has one view, the sheet.
 */
export const CHAT_VIEWS = ["sidebar", "floating", "fullscreen"] as const;
export type ChatView = (typeof CHAT_VIEWS)[number];
/** The two views the panel itself takes; `fullscreen` is the page. */
export type PanelView = Exclude<ChatView, "fullscreen">;

export const CHAT_VIEW_STORAGE_KEY = "deep-agent-sidebar:view";

export const parseChatView = (raw: string | null): ChatView =>
  (CHAT_VIEWS as readonly string[]).includes(raw ?? "") ? (raw as ChatView) : "sidebar";

/** The floating window: a fixed size, a fixed corner — not dragged, not resized. */
export const FLOATING_WINDOW = { width: 420, height: 540, margin: 24, radius: 20 } as const;

export type PanelBox = {
  top: number;
  right: number;
  bottom: number;
  width: number;
  borderRadius: number;
  opacity: number;
  scale: number;
};

/**
 * Where the panel's box is, in px from the viewport's edges. One box animated
 * between these targets is the whole motion: the dock slides in from the right
 * edge, the window fades up in its corner, and a change of view while it is open
 * morphs one into the other.
 */
export const panelBox = ({
  view,
  open,
  sidebarWidth,
  viewportHeight,
}: {
  view: PanelView;
  open: boolean;
  sidebarWidth: number;
  viewportHeight: number;
}): PanelBox => {
  if (view === "sidebar") {
    return {
      top: 0,
      right: open ? 0 : -sidebarWidth,
      bottom: 0,
      width: sidebarWidth,
      borderRadius: 0,
      opacity: 1,
      scale: 1,
    };
  }
  const { width, height, margin, radius } = FLOATING_WINDOW;
  return {
    // A short viewport gets a shorter window, never one that runs off the top.
    top: Math.max(margin, viewportHeight - margin - height),
    right: margin,
    bottom: margin,
    width,
    borderRadius: radius,
    opacity: open ? 1 : 0,
    scale: open ? 1 : 0.96,
  };
};

/**
 * The page to go back to when the chat leaves fullscreen: the URL the person was
 * on, app-relative — without the organization segment and `?company=`, which the
 * scoped router adds back from the current selection.
 */
export const appRelativePath = (pathname: string, search: string): string => {
  const [, , ...rest] = pathname.split("/");
  const params = new URLSearchParams(search);
  params.delete("company");
  const query = params.toString();
  return `/${rest.join("/")}${query ? `?${query}` : ""}`;
};
